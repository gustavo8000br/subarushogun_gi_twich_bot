import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);
const yaml = require('js-yaml');
const workflow = (() => { try { return readFileSync(`${root}/.github/workflows/main-cd.yml`, 'utf8'); } catch { return ''; } })();
const parsedWorkflow = yaml.load(workflow);
const image = 'ghcr.io/$GITHUB_REPOSITORY';

describe('GHCR multi-platform publish contract', () => {
  it('publishes each Linux architecture and a combined manifest only after main CI passes', () => {
    const build = parsedWorkflow.jobs['build-image'];
    const publish = parsedWorkflow.jobs['publish-image'];
    expect(build.needs).toEqual(['quality-gates']);
    expect(publish.needs).toEqual(['quality-gates', 'build-image']);
    expect(workflow).toMatch(/branches:\s*\n\s*- main/);
    for (const job of [build, publish]) {
      expect(job.permissions).toEqual({ contents: 'read', packages: 'write' });
      expect(job.steps.some((step) => step.run?.includes('docker login ghcr.io'))).toBe(true);
    }
    expect(workflow).toContain(`--tag "${image}:main-linux-amd64"`);
    expect(workflow).toContain(`--tag "${image}:main-linux-arm64"`);
    expect(workflow).toContain(`--tag "${image}:main"`);
  });

  it('builds each architecture on its own native runner without emulation', () => {
    const build = parsedWorkflow.jobs['build-image'];
    expect(build.strategy['fail-fast']).toBe(false);
    expect(build.strategy.matrix.include).toEqual([
      { arch: 'amd64', runner: 'ubuntu-24.04' },
      { arch: 'arm64', runner: 'ubuntu-24.04-arm' },
    ]);
    expect(build['runs-on']).toBe('${{ matrix.runner }}');
    expect(build['timeout-minutes']).toBeLessThanOrEqual(35);
    expect(workflow).not.toContain('setup-qemu-action');
    const step = build.steps.find((candidate) => candidate.name === 'Build and publish ${{ matrix.arch }} image');
    expect(step.env).toEqual({ ARCH: '${{ matrix.arch }}' });
    expect(step.run).toContain('--platform "linux/$ARCH"');
    expect(step.run).toContain('--build-arg "PRODUCT_VERSION=$PRODUCT_VERSION"');
    expect(step.run).toContain('--label "org.opencontainers.image.source=https://github.com/$GITHUB_REPOSITORY"');
    expect(step.run).toContain('--cache-from "type=gha,scope=container-linux-$ARCH"');
    expect(step.run).toContain('--cache-to "type=gha,scope=container-linux-$ARCH,mode=max"');
  });

  it('uses the exact seven-character materialized product identity for versioned platform and manifest tags', () => {
    expect(workflow).toContain('materialize-version.mjs');
    expect(workflow).toContain(`--tag "${image}:$PRODUCT_VERSION-linux-$ARCH"`);
    expect(workflow).toContain(`--tag "${image}:$PRODUCT_VERSION"`);
  });

  it('promotes moving architecture tags only from immutable images after confirming the source is current', () => {
    const buildRuns = parsedWorkflow.jobs['build-image'].steps.map((step) => step.run ?? '').join('\n');
    expect(buildRuns).toContain(`--tag "${image}:$GITHUB_SHA-linux-$ARCH"`);
    expect(buildRuns).not.toContain(`${image}:main`);
    expect(workflow).toContain('Promote current architecture images and moving main manifest');
    expect(workflow).toContain(`"${image}:$GITHUB_SHA-linux-amd64"`);
    expect(workflow).toContain(`"${image}:$GITHUB_SHA-linux-arm64"`);
  });

  it('publishes the exact versioned manifest even when a newer main commit supersedes this run', () => {
    const steps = parsedWorkflow.jobs['publish-image'].steps;
    const versionManifest = steps.find((step) => step.name === 'Publish and verify versioned multi-platform manifest');
    const movingTags = steps.find((step) => step.name === 'Promote current architecture images and moving main manifest');

    expect(versionManifest).toBeDefined();
    expect(versionManifest.if).toBeUndefined();
    expect(versionManifest.run).toContain(`--tag "${image}:$PRODUCT_VERSION"`);
    expect(versionManifest.run).toContain(`${image}:$GITHUB_SHA-linux-amd64`);
    expect(versionManifest.run).toContain(`${image}:$GITHUB_SHA-linux-arm64`);
    expect(movingTags.if).toContain("steps.source-current.outputs.current == 'true'");
    expect(movingTags.run).toContain(`--tag "${image}:main"`);
    expect(movingTags.run).not.toContain(`--tag "${image}:$PRODUCT_VERSION"`);
  });

  it('binds the versioned manifest to the full source SHA before it can be resolved by a release', () => {
    const steps = parsedWorkflow.jobs['publish-image'].steps;
    const manifest = steps.find((step) => step.name === 'Publish and verify versioned multi-platform manifest');

    expect(manifest.run).toContain('--annotation "index:org.opencontainers.image.revision=$GITHUB_SHA"');
    expect(manifest.run).toContain('.annotations["org.opencontainers.image.revision"]');
    expect(manifest.run).toContain('== $sha');
    expect(manifest.run).toContain('--arg sha "$GITHUB_SHA"');
  });
});
