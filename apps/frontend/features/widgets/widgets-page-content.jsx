'use client';

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { apiClient } from '../../lib/api/client.mjs';
import { usePanel } from '../panel-shell/panel-provider.jsx';
import { buildOverlayWidgetPayload, countOverlayTextCodePoints } from '../../../shared/panel/overlay-widget-form.mjs';
import { WidgetLinkDialog } from './widget-link-dialog.jsx';
import { wrongHostForPanel } from '../panel-shell/wrong-host.mjs';
import { WrongHostMessage } from '../panel-shell/wrong-host-message.jsx';
import { WRONG_ORIGIN_CODE } from '../../lib/api/wrong-origin.mjs';
import { createWidgetFormValues, DEFAULT_WIDGET_STYLE, minimumWidgetHeight, QUEUE_WIDGET_SOURCES, validateWidgetProjection, WIDGET_SOURCE_KEYS, WIDGET_STYLE_FIELDS } from './widget-management.mjs';

function safeReferenceId(error) {
  return typeof error?.referenceId === 'string' && /^[A-Za-z0-9_.-]{1,64}$/.test(error.referenceId)
    ? error.referenceId : null;
}

const STYLE_LABELS = Object.freeze({
  textColor: 'panel.widget.style.text_color', backgroundColor: 'panel.widget.style.background_color',
  backgroundOpacity: 'panel.widget.style.background_opacity', fontFamily: 'panel.widget.style.font_family',
  fontSize: 'panel.widget.style.font_size', fontWeight: 'panel.widget.style.font_weight',
  alignment: 'panel.widget.style.alignment', effect: 'panel.widget.style.effect',
  outlineWidth: 'panel.widget.style.outline_width', shadowBlur: 'panel.widget.style.shadow_blur',
  shadowOffsetX: 'panel.widget.style.shadow_x', shadowOffsetY: 'panel.widget.style.shadow_y',
  width: 'panel.widget.style.width', height: 'panel.widget.style.height',
  marginTop: 'panel.widget.style.margin_top', marginRight: 'panel.widget.style.margin_right',
  marginBottom: 'panel.widget.style.margin_bottom', marginLeft: 'panel.widget.style.margin_left',
  overflow: 'panel.widget.style.overflow',
});

const SOURCE_SAMPLE_KEYS = Object.freeze({
  account_label: 'panel.widget.preview.account', queue_name: 'panel.widget.preview.queue',
  queue_state: 'panel.widget.preview.open', queue_waiting_count: 'panel.widget.preview.waiting', next_waiting_viewer_display_name: 'panel.widget.preview.next',
  called_viewer_display_name: 'panel.widget.preview.called', called_viewer_position: 'panel.widget.preview.position',
});

function styleFromForm(values) {
  const style = {};
  for (const field of WIDGET_STYLE_FIELDS) {
    if (field === 'width' || field === 'height') style[field] = String(values[field]).toLowerCase() === 'auto' ? 'auto' : Number(values[field]);
    else if (['backgroundOpacity', 'fontSize', 'fontWeight', 'outlineWidth', 'shadowBlur', 'shadowOffsetX', 'shadowOffsetY', 'marginTop', 'marginRight', 'marginBottom', 'marginLeft'].includes(field)) style[field] = Number(values[field]);
    else style[field] = values[field];
  }
  return style;
}

function formData(values) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, String(value ?? ''));
  return data;
}

function previewStyle(values) {
  const color = values.textColor;
  const bg = values.backgroundColor;
  const opacity = Math.max(0, Math.min(100, Number(values.backgroundOpacity) || 0)) / 100;
  const rgba = `rgba(${Number.parseInt(bg.slice(1, 3), 16)}, ${Number.parseInt(bg.slice(3, 5), 16)}, ${Number.parseInt(bg.slice(5, 7), 16)}, ${opacity})`;
  return {
    color, backgroundColor: rgba, fontFamily: values.fontFamily, fontSize: `${values.fontSize}px`, fontWeight: values.fontWeight,
    textAlign: values.alignment, width: values.width === 'auto' ? 'auto' : `${values.width}px`,
    minHeight: values.height === 'auto' ? 'auto' : `${values.height}px`,
    margin: `${values.marginTop}px ${values.marginRight}px ${values.marginBottom}px ${values.marginLeft}px`,
    WebkitTextStroke: values.effect === 'outline' ? `${values.outlineWidth}px ${color}` : undefined,
    textShadow: values.effect === 'shadow' ? `${values.shadowOffsetX}px ${values.shadowOffsetY}px ${values.shadowBlur}px #000` : undefined,
    whiteSpace: values.overflow === 'ellipsis' ? 'nowrap' : undefined,
    overflow: ['clip', 'ellipsis'].includes(values.overflow) ? 'hidden' : undefined,
    textOverflow: values.overflow === 'ellipsis' ? 'ellipsis' : undefined,
    overflowWrap: values.overflow === 'wrap' ? 'anywhere' : undefined,
  };
}

export function WidgetsPageView({ t, request = apiClient.request, queues = [], initialStatus = 'loading' }) {
  const [widgets, setWidgets] = useState([]);
  const [loadStatus, setLoadStatus] = useState(initialStatus);
  const [editor, setEditor] = useState(null);
  const [values, setValues] = useState(() => createWidgetFormValues());
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [linkDialog, setLinkDialog] = useState(null);
  const [focusTarget, setFocusTarget] = useState(null);
  const [confirmation, setConfirmation] = useState(null);
  const [conflictLatest, setConflictLatest] = useState(null);
  const [conflictMissing, setConflictMissing] = useState(false);
  const [baseline, setBaseline] = useState(() => JSON.stringify(createWidgetFormValues()));
  const [loadErrorReference, setLoadErrorReference] = useState(null);
  const hasLoadedWidgets = useRef(false);
  const loadErrorReferenceRef = useRef(null);
  const openerRef = useRef(null);
  const discardOriginRef = useRef(null);
  const dirtyRef = useRef(false);
  dirtyRef.current = Boolean(editor) && JSON.stringify(values) !== baseline;

  // F-01: a dirty draft is never discarded without the two-button confirmation; a clean form closes directly.
  const requestCloseEditor = useCallback(() => {
    if (dirtyRef.current) {
      discardOriginRef.current = document.activeElement;
      setConfirmation({ action: 'discard' });
    } else setEditor(null);
  }, []);

  const loadWidgets = useCallback(async () => {
    setLoadStatus('loading');
    try {
      const result = validateWidgetProjection(await request('/api/overlay-widgets'));
      setWidgets(result);
      hasLoadedWidgets.current = true;
      setLoadStatus('ready');
      loadErrorReferenceRef.current = null;
      setLoadErrorReference(null);
      return true;
    } catch (error) {
      setLoadStatus(hasLoadedWidgets.current ? 'ready' : 'error');
      const referenceId = safeReferenceId(error);
      loadErrorReferenceRef.current = referenceId;
      setLoadErrorReference(referenceId);
      return false;
    }
  }, [request]);

  useEffect(() => { void loadWidgets(); }, [loadWidgets]);

  useEffect(() => {
    const active = Boolean(editor || confirmation);
    if (!active) return undefined;
    const dialog = document.querySelector('.widget-editor-backdrop [role="alertdialog"]') ?? document.querySelector('.widget-editor-backdrop [role="dialog"]');
    if (!dialog) return undefined;
    if (!openerRef.current?.isConnected) openerRef.current = document.activeElement;
    const focusable = () => [...dialog.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])')];
    focusable()[0]?.focus();
    if (!confirmation && discardOriginRef.current) {
      // Keep editing: return to where the person was inside the editor.
      if (discardOriginRef.current.isConnected && dialog.contains(discardOriginRef.current)) discardOriginRef.current.focus();
      discardOriginRef.current = null;
    }
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (confirmation) setConfirmation(null);
        else if (!busy) requestCloseEditor();
      } else if (event.key === 'Tab') {
        const items = focusable();
        if (!items.length) return;
        if (event.shiftKey && document.activeElement === items[0]) { event.preventDefault(); items.at(-1).focus(); }
        else if (!event.shiftKey && document.activeElement === items.at(-1)) { event.preventDefault(); items[0].focus(); }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      // Nested dialogs (editor + discard confirmation) keep the original opener; restore it only when none remains.
      if (!document.querySelector('.widget-editor-backdrop')) {
        const opener = openerRef.current;
        openerRef.current = null;
        if (opener?.isConnected) opener.focus();
      }
    };
  }, [busy, confirmation, editor, requestCloseEditor]);

  // Explicit focus return after the one-time link dialog closes (the opener may be unmounted).
  useEffect(() => {
    if (!focusTarget || loadStatus === 'loading') return;
    const card = focusTarget.widgetId ? document.querySelector(`[data-widget-id="${globalThis.CSS.escape(focusTarget.widgetId)}"]`) : null;
    const target = focusTarget.actions.map((action) => card?.querySelector(`[data-widget-action="${action}"]`)).find(Boolean)
      ?? document.querySelector('[data-widget-action="create"]');
    target?.focus();
    setFocusTarget(null);
  }, [focusTarget, loadStatus, widgets]);

  const activeQueues = useMemo(() => queues.filter((queue) => !queue.isDeleted && queue.lifecycleStatus !== 'deleting' && queue.lifecycleStatus !== 'deleted'), [queues]);
  const previewText = values.sourceType === 'fixed_text'
    ? values.fixedText || t('panel.widget.preview_example')
    : values.sourceType === 'queue_name'
      ? activeQueues.find((queue) => queue.id === values.queueId)?.title ?? t('panel.widget.preview.queue')
      : t(SOURCE_SAMPLE_KEYS[values.sourceType] ?? 'panel.widget.preview_example');

  function openEditor(widget = null) {
    const initial = createWidgetFormValues(widget);
    setValues(initial);
    setBaseline(JSON.stringify(initial));
    setEditor(widget ? { id: widget.id, version: widget.version } : { id: null, version: null });
    setConflictLatest(null);
    setConflictMissing(false);
    setNotice(null);
  }

  function updateValue(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  }

  async function saveWidget(event) {
    event.preventDefault();
    if (conflictMissing) return;
    if (QUEUE_WIDGET_SOURCES.has(values.sourceType) && !activeQueues.some((queue) => queue.id === values.queueId)) {
      document.querySelector('[name="queueId"]')?.focus();
      return;
    }
    setBusy(true);
    setNotice(null);
    setConflictLatest(null);
    setConflictMissing(false);
    try {
      const payload = buildOverlayWidgetPayload(formData({ ...values, ...styleFromForm(values) }));
      const result = editor.id
        ? await request(`/api/overlay-widgets/${editor.id}`, { method: 'PATCH', body: JSON.stringify({ expectedVersion: editor.version, changes: payload }) })
        : await request('/api/overlay-widgets', { method: 'POST', body: JSON.stringify(payload) });
      const action = editor.id ? 'saved' : 'created';
      setEditor(null);
      if (result?.capabilityUrl) setLinkDialog({ url: result.capabilityUrl, origin: 'create', widgetId: result.widget?.id ?? null });
      const refreshed = await loadWidgets();
      setNotice(refreshed
        ? { key: `panel.widget.notice.${action}`, tone: 'success' }
        : { key: 'panel.widget.notice.refresh_failed', values: { action: t(`panel.widget.notice.action_${action}`) }, tone: 'error', referenceId: loadErrorReferenceRef.current });
    } catch (error) {
      if (error?.status === 409) setConflictMissing(false);
      setNotice(failureNotice(error, { key: error?.status === 409 ? 'panel.widget.notice.conflict' : 'panel.widget.notice.error', tone: 'error', referenceId: safeReferenceId(error) }));
    } finally { setBusy(false); }
  }

  async function runAction(widget, action) {
    setBusy(true); setNotice(null);
    try {
      if (action === 'regenerate') {
        const result = await request(`/api/overlay-widgets/${widget.id}/regenerate`, { method: 'POST', body: JSON.stringify({ expectedVersion: widget.version }) });
        setConfirmation(null);
        setLinkDialog({ url: result.capabilityUrl, origin: widget.capabilityActive ? 'regenerate' : 'generate', widgetId: widget.id });
      } else if (action === 'revoke') {
        await request(`/api/overlay-widgets/${widget.id}/revoke`, { method: 'POST', body: JSON.stringify({ expectedVersion: widget.version }) });
        // F-04: the revoked card replaces its Regenerate/Revoke buttons with Generate link.
        setFocusTarget({ widgetId: widget.id, actions: ['generate', 'edit'] });
      } else {
        await request(`/api/overlay-widgets/${widget.id}`, { method: 'DELETE', body: JSON.stringify({ expectedVersion: widget.version }) });
        // F-04: next card's Edit, else the previous one, else the Create button.
        const index = widgets.findIndex((item) => item.id === widget.id);
        const neighbor = widgets[index + 1] ?? widgets[index - 1] ?? null;
        setFocusTarget({ widgetId: neighbor?.id ?? null, actions: ['edit'] });
      }
      setConfirmation(null);
      const refreshed = await loadWidgets();
      if (action !== 'regenerate') setNotice(refreshed
        ? { key: `panel.widget.notice.${action === 'revoke' ? 'revoked' : 'deleted'}`, tone: 'success' }
        : { key: 'panel.widget.notice.refresh_failed', values: { action: t(`panel.widget.notice.action_${action === 'revoke' ? 'revoked' : 'deleted'}`) }, tone: 'error', referenceId: loadErrorReferenceRef.current });
    } catch (error) {
      setConfirmation(null);
      setNotice(failureNotice(error, { key: error?.status === 409 ? 'panel.widget.notice.conflict' : 'panel.widget.notice.error', tone: 'error', referenceId: safeReferenceId(error) }));
    } finally { setBusy(false); }
  }

  function closeLinkDialog({ copied }) {
    const closed = linkDialog;
    setLinkDialog(null);
    if (!copied) setNotice({ key: 'panel.widget.notice.link_closed_uncopied', tone: 'success' });
    setFocusTarget({
      widgetId: closed?.widgetId ?? null,
      actions: copied && closed?.origin === 'create' ? ['edit'] : ['regenerate', 'generate', 'edit'],
    });
  }

  async function refreshConflictWidget() {
    if (!editor?.id || busy) return;
    setBusy(true);
    try {
      const result = validateWidgetProjection(await request('/api/overlay-widgets'));
      setWidgets(result);
      hasLoadedWidgets.current = true;
      setLoadStatus('ready');
      loadErrorReferenceRef.current = null;
      const latest = result.find((item) => item.id === editor.id);
      setConflictLatest(latest ?? null);
      setConflictMissing(!latest);
      setNotice({ key: latest ? 'panel.widget.notice.conflict_refreshed' : 'panel.widget.notice.conflict_missing', tone: latest ? 'success' : 'error' });
    } catch (error) {
      const referenceId = safeReferenceId(error);
      loadErrorReferenceRef.current = referenceId;
      setLoadErrorReference(referenceId);
      setNotice({ key: 'panel.widget.notice.error', tone: 'error', referenceId });
    } finally { setBusy(false); }
  }

  function replaceDraftWithLatest() {
    if (!editor?.id || !conflictLatest) return;
    const latest = createWidgetFormValues(conflictLatest);
    setValues(latest);
    setBaseline(JSON.stringify(latest));
    setEditor({ id: conflictLatest.id, version: conflictLatest.version });
    setConflictLatest(null);
    setConflictMissing(false);
    setNotice({ key: 'panel.widget.notice.conflict_replaced', tone: 'success' });
  }

  return <>
    <div className="page-heading">
      <div><p className="eyebrow">{t('panel.widgets.eyebrow')}</p><h1>{t('panel.widgets.title')}</h1><p className="page-description">{t('panel.widgets.description')}</p></div>
      <button className="button button-primary" type="button" data-widget-action="create" onClick={() => openEditor()}>{t('panel.widgets.create')}</button>
    </div>
    <p className="status-card widgets-obs-help">{t('panel.widget.obs_help')}</p>
    {notice && !editor && loadStatus !== 'error' ? <div className={`status-card${notice.tone === 'error' ? ' error-card' : ''}`} role={notice.tone === 'error' ? 'alert' : 'status'}><p><NoticeText notice={notice} t={t} /></p>{notice.referenceId ? <small>{t('panel.widget.notice.reference', { values: { id: notice.referenceId } })}</small> : null}<button className="button button-secondary" type="button" onClick={() => void loadWidgets()}>{t('panel.widgets.refresh')}</button></div> : null}
    <section className="widgets-section" aria-labelledby="widgets-list-title">
      <div className="section-heading"><div><p className="eyebrow">{t('panel.widgets.list_eyebrow')}</p><h2 id="widgets-list-title">{t('panel.widgets.list_title')}</h2></div></div>
      {loadStatus === 'loading' ? <p className="status-card" role="status">{t('panel.widgets.loading')}</p> : null}
    {loadStatus === 'error' ? <div className="status-card error-card" role="alert"><p>{t('panel.widgets.load_failed')}</p>{loadErrorReference ? <small>{t('panel.widget.notice.reference', { values: { id: loadErrorReference } })}</small> : null}<button className="button button-secondary" type="button" onClick={() => void loadWidgets()}>{t('panel.widgets.refresh')}</button></div> : null}
      {loadStatus === 'ready' && !widgets.length ? <div className="empty-state widget-empty-state"><span className="widget-empty-icon" aria-hidden="true">◌</span><strong>{t('panel.widget.empty.title')}</strong><small>{t('panel.widget.empty.hint')}</small><button className="button button-primary" type="button" onClick={() => openEditor()}>{t('panel.widget.create_first')}</button></div> : null}
      {loadStatus === 'ready' && widgets.length ? <div className="widgets-grid">{widgets.map((widget) => {
        const queue = queues.find((item) => item.id === widget.queueId);
        const stateKey = widget.deleted ? 'unavailable' : widget.capabilityActive ? 'active' : 'revoked';
        const preview = widget.sourceType === 'fixed_text' ? widget.fixedText : widget.fallbackText || t('panel.widget.preview_example');
        const identity = widgetIdentity(widget, queue, t);
        const named = (key) => t('panel.widget.action.named', { values: { action: t(key), label: identity.label, id: identity.id } });
        return <article className="widget-card" key={widget.id} data-widget-id={widget.id}>
          <div className="widget-card-heading"><h3>{t(WIDGET_SOURCE_KEYS[widget.sourceType] ?? 'panel.widget.source.fixed_text')} <span className="widget-card-id">{identity.id}</span></h3><span className={`status-pill${widget.capabilityActive ? ' status-connected' : ''}`}>{t(`panel.widget.status.${stateKey}`)}</span></div>
          <p className="muted">{t('panel.widget.card_details', { values: { queue: queue ? `${queue.title} · ` : '', width: widget.style.width ?? t('panel.widget.auto'), height: widget.style.height ?? t('panel.widget.auto'), id: widget.id.slice(0, 8) } })}</p>
          <p className="widget-card-preview">{preview}</p>
          <div className="widget-card-actions"><button className="button button-secondary" type="button" data-widget-action="edit" aria-label={named('panel.widget.action.edit')} onClick={() => openEditor(widget)}>{t('panel.widget.action.edit')}</button>
            {widget.capabilityActive ? <><button className="button button-secondary" type="button" data-widget-action="regenerate" aria-label={named('panel.widget.action.regenerate')} onClick={() => setConfirmation({ widget, action: 'regenerate' })}>{t('panel.widget.action.regenerate')}</button><button className="button button-danger" type="button" aria-label={named('panel.widget.action.revoke')} onClick={() => setConfirmation({ widget, action: 'revoke' })}>{t('panel.widget.action.revoke')}</button></> : null}
            {!widget.capabilityActive && !widget.deleted ? <button className="button button-secondary" type="button" data-widget-action="generate" aria-label={named('panel.widget.action.generate')} onClick={() => void runAction(widget, 'regenerate')}>{t('panel.widget.action.generate')}</button> : null}
            <button className="button button-danger" type="button" aria-label={named('panel.widget.action.delete')} onClick={() => setConfirmation({ widget, action: 'delete' })}>{t('panel.widget.action.delete')}</button>
          </div>
        </article>;
      })}</div> : null}
    </section>

    {editor ? <div className="widget-editor-backdrop" role="presentation" onMouseDown={(event) => { if (event.target !== event.currentTarget) return; event.preventDefault(); /* keep focus where it is: the browser default would blur it to <body> after the discard dialog took focus */ if (!busy) requestCloseEditor(); }}>
      <section className="widget-editor" role="dialog" aria-modal="true" aria-labelledby="widget-editor-title" inert={confirmation?.action === 'discard'}>
        <div className="widget-editor-heading"><div><p className="eyebrow">{t('panel.widget.preview_eyebrow')}</p><h2 id="widget-editor-title">{t(editor.id ? 'panel.widget.editor.edit' : 'panel.widget.editor.create')}</h2></div><button className="icon-button" type="button" aria-label={t('panel.widget.close')} disabled={busy} onClick={requestCloseEditor}>×</button></div>
        <div className="widget-editor-body"><form className="widget-editor-form" onSubmit={saveWidget}>
          <label><span>{t('panel.widget.source_label')}</span><select name="sourceType" value={values.sourceType} onChange={updateValue} aria-describedby="widget-source-help">{Object.entries(WIDGET_SOURCE_KEYS).map(([value, key]) => <option key={value} value={value}>{t(key)}</option>)}</select></label>
          <small id="widget-source-help">{t('panel.widget.source.help')}</small>
          {QUEUE_WIDGET_SOURCES.has(values.sourceType) ? <>
            <label><span>{t('panel.widget.queue_label')}</span><select name="queueId" value={values.queueId} onChange={updateValue} required disabled={!activeQueues.length} aria-describedby="widget-queue-help"><option value="">{t('panel.widget.queue.select')}</option>{activeQueues.map((queue) => <option key={queue.id} value={queue.id}>{queue.title}</option>)}</select></label>
            <small id="widget-queue-help">{t('panel.widget.queue.help')}</small>
            {!activeQueues.length ? <p className="muted widget-queue-empty" role="status"><span>{t('panel.widget.queue.empty')}</span> <a href="/queues/" target="_blank" rel="noreferrer">{t('panel.widget.queue.create')}</a><small>{t('panel.widget.queue.create_hint')}</small></p> : null}
          </> : null}
          {values.sourceType === 'fixed_text' ? <><label><span>{t('panel.widget.fixed_text_label')}</span><textarea name="fixedText" maxLength={960} value={values.fixedText} onChange={updateValue} aria-describedby="widget-fixed-count"/></label><small id="widget-fixed-count">{countOverlayTextCodePoints(values.fixedText)}/240</small></> : null}
          <label><span>{t('panel.widget.fallback_label')}</span><input name="fallbackText" maxLength={960} value={values.fallbackText} onChange={updateValue} aria-describedby="widget-fallback-count"/></label>
          <small id="widget-fallback-count">{countOverlayTextCodePoints(values.fallbackText)}/240</small>
          <fieldset><legend>{t('panel.widget.appearance')}</legend><div className="widget-style-grid">{WIDGET_STYLE_FIELDS.map((field) => field === 'height'
            ? <Fragment key={field}>
              <label>{t(STYLE_LABELS[field])}{renderStyleInput(field, values[field], updateValue, t, 'widget-height-hint widget-height-recommended')}</label>
              <small id="widget-height-hint" className="widget-style-hint">{t('panel.widget.height_hint', { values: { min: formMinimumHeight(values) } })}</small>
              <small id="widget-height-recommended" className="widget-style-hint">{t('panel.widget.recommended_height', { values: { height: formRecommendedHeight(values) } })}</small>
              {isHeightBelowMinimum(values) ? <small className="widget-style-hint widget-style-warning" role="status">{t('panel.widget.height_below_min', { values: { min: formMinimumHeight(values) } })}</small> : null}
            </Fragment>
            : <label key={field}>{t(STYLE_LABELS[field])}{renderStyleInput(field, values[field], updateValue, t)}</label>)}</div></fieldset>
          {notice ? <div className={`status-card${notice.tone === 'error' ? ' error-card' : ''}`} role={notice.tone === 'error' ? 'alert' : 'status'}><p><NoticeText notice={notice} t={t} /></p>{notice.referenceId ? <small>{t('panel.widget.notice.reference', { values: { id: notice.referenceId } })}</small> : null}{notice.key === 'panel.widget.notice.conflict' && editor.id ? <><p>{t('panel.widget.conflict.refresh_hint')}</p><button className="button button-secondary" type="button" disabled={busy} onClick={() => void refreshConflictWidget()}>{t('panel.widget.conflict.refresh')}</button></> : null}{conflictLatest ? <div className="widget-conflict-latest"><h3>{t('panel.widget.conflict.latest_title')}</h3><p>{t(WIDGET_SOURCE_KEYS[conflictLatest.sourceType] ?? 'panel.widget.source.fixed_text')}</p><p>{conflictLatest.sourceType === 'fixed_text' ? conflictLatest.fixedText : conflictLatest.fallbackText || t('panel.widget.preview_example')}</p><p>{conflictLatest.fallbackText}</p><button className="button button-secondary" type="button" disabled={busy} onClick={replaceDraftWithLatest}>{t('panel.widget.conflict.replace_draft')}</button></div> : null}</div> : null}
          <div className="widget-editor-actions"><button className="button button-secondary" type="button" disabled={busy} onClick={conflictMissing ? () => setEditor(null) : requestCloseEditor}>{t(conflictMissing ? 'panel.widget.close_without_saving' : 'panel.widget.cancel')}</button><button className="button button-primary" type="submit" disabled={busy || conflictMissing || (QUEUE_WIDGET_SOURCES.has(values.sourceType) && !activeQueues.length)}>{t(busy ? 'panel.widget.saving' : 'panel.widget.save')}</button></div>
        </form><div className="widget-preview-box"><p className="eyebrow">{t('panel.widget.preview_eyebrow')}</p><div className="widget-live-preview" style={previewStyle(values)}>{previewText}</div></div></div>
      </section>
    </div> : null}

    {linkDialog ? <WidgetLinkDialog key={linkDialog.url} t={t} url={linkDialog.url} onClosed={closeLinkDialog} /> : null}

    {confirmation?.action === 'discard' ? <div className="widget-editor-backdrop widget-secret-backdrop"><section className="widget-secret-dialog" role="alertdialog" aria-modal="true" aria-labelledby="widget-confirm-title" aria-describedby="widget-confirm-body"><p className="eyebrow">{t('panel.dialog.confirm_action')}</p><h2 id="widget-confirm-title">{t('panel.widget.editor.discard.title')}</h2><p id="widget-confirm-body">{t('panel.widget.editor.discard.body')}</p><div className="widget-editor-actions"><button className="button button-secondary" type="button" onClick={() => setConfirmation(null)}>{t('panel.widget.editor.discard.keep')}</button><button className="button button-danger" type="button" onClick={() => { discardOriginRef.current = null; setConfirmation(null); setEditor(null); }}>{t('panel.widget.editor.discard.confirm')}</button></div></section></div> : null}

    {confirmation && confirmation.action !== 'discard' ? <div className="widget-editor-backdrop widget-secret-backdrop"><section className="widget-secret-dialog" role="alertdialog" aria-modal="true" aria-labelledby="widget-confirm-title" aria-describedby="widget-confirm-target"><p className="eyebrow">{t('panel.dialog.confirm_action')}</p><h2 id="widget-confirm-title">{t(`panel.widget.confirm.${confirmation.action}`)}</h2><p id="widget-confirm-target" className="widget-confirm-target">{t('panel.widget.confirm.target', { values: widgetIdentity(confirmation.widget, queues.find((item) => item.id === confirmation.widget.queueId), t) })}</p><div className="widget-editor-actions"><button className="button button-secondary" type="button" disabled={busy} onClick={() => setConfirmation(null)}>{t('panel.dialog.cancel')}</button><button className="button button-danger" type="button" disabled={busy} onClick={() => void runAction(confirmation.widget, confirmation.action)}>{t('panel.dialog.confirm')}</button></div></section></div> : null}
  </>;
}

// F-02/F-03: the identity shown in cards, action names and confirmations (source label, queue title when present, 8-character id).
function widgetIdentity(widget, queue, t) {
  const source = t(WIDGET_SOURCE_KEYS[widget.sourceType] ?? 'panel.widget.source.fixed_text');
  return { label: queue ? t('panel.widget.identity.with_queue', { values: { source, queue: queue.title } }) : source, id: widget.id.slice(0, 8) };
}

// D-3: a mutation refused for its Origin at a loopback IP literal is explained (with the localhost link) inside the
// dialog, where the person is looking, instead of the generic text. NoticeText shows it only at a loopback IP literal.
function failureNotice(error, fallback) {
  return error?.code === WRONG_ORIGIN_CODE ? { key: 'panel.error.wrong_host', tone: 'error', wrongHost: true } : fallback;
}

function NoticeText({ notice, t }) {
  const wrongHost = notice.wrongHost ? wrongHostForPanel() : null;
  if (wrongHost) return <WrongHostMessage wrongHost={wrongHost} t={t} />;
  return t(notice.key === 'panel.error.wrong_host' ? 'panel.widget.notice.error' : notice.key, notice.values ? { values: notice.values } : undefined);
}

function formMinimumHeight(values) {
  const size = String(values.fontSize).trim() === '' || !Number.isFinite(Number(values.fontSize)) ? DEFAULT_WIDGET_STYLE.fontSize : Number(values.fontSize);
  return minimumWidgetHeight(size);
}

// The margins are applied outside the widget box, so the Browser Source also has to fit them.
function formRecommendedHeight(values) {
  const height = String(values.height).trim();
  const boxHeight = Math.max(formMinimumHeight(values), /^\d+$/.test(height) ? Number(height) : 0);
  return boxHeight + Number(values.marginTop) + Number(values.marginBottom);
}

function isHeightBelowMinimum(values) {
  const height = String(values.height).trim();
  return /^\d+$/.test(height) && Number(height) < formMinimumHeight(values);
}

// D-4: option labels are localized; the technical value sent to the API stays the raw one (value attribute).
const STYLE_CHOICE_KEYS = Object.freeze({
  fontFamily: Object.freeze({
    'system-ui': 'panel.widget.font.system', 'Arial, sans-serif': 'panel.widget.font.arial', 'Verdana, sans-serif': 'panel.widget.font.verdana',
    'Georgia, serif': 'panel.widget.font.georgia', 'Courier New, monospace': 'panel.widget.font.courier',
  }),
  fontWeight: Object.freeze(Object.fromEntries(['300', '400', '500', '600', '700', '800', '900'].map((weight) => [weight, `panel.widget.weight.${weight}`]))),
  alignment: Object.freeze({ left: 'panel.widget.alignment.left', center: 'panel.widget.alignment.center', right: 'panel.widget.alignment.right' }),
  effect: Object.freeze({ none: 'panel.widget.effect.none', outline: 'panel.widget.effect.outline', shadow: 'panel.widget.effect.shadow' }),
  overflow: Object.freeze({ wrap: 'panel.widget.overflow.wrap', clip: 'panel.widget.overflow.clip', ellipsis: 'panel.widget.overflow.ellipsis' }),
});

function renderStyleInput(field, value, onChange, t, describedBy) {
  const common = { name: field, value, onChange, ...(describedBy ? { 'aria-describedby': describedBy } : {}) };
  if (['textColor', 'backgroundColor'].includes(field)) return <input {...common} type="color" />;
  if (['fontFamily', 'fontWeight', 'alignment', 'effect', 'overflow'].includes(field)) {
    const choices = {
      fontFamily: ['system-ui', 'Arial, sans-serif', 'Verdana, sans-serif', 'Georgia, serif', 'Courier New, monospace'],
      fontWeight: ['300', '400', '500', '600', '700', '800', '900'], alignment: ['left', 'center', 'right'],
      effect: ['none', 'outline', 'shadow'], overflow: ['wrap', 'clip', 'ellipsis'],
    }[field];
    return <select {...common}>{choices.map((choice) => <option key={choice} value={choice}>{STYLE_CHOICE_KEYS[field]?.[choice] ? t(STYLE_CHOICE_KEYS[field][choice]) : choice}</option>)}</select>;
  }
  if (['width', 'height'].includes(field)) return <input {...common} type="text" />;
  const limits = { backgroundOpacity: [0, 100], fontSize: [8, 128], fontWeight: [300, 900], outlineWidth: [1, 8], shadowBlur: [0, 32], shadowOffsetX: [-32, 32], shadowOffsetY: [-32, 32], marginTop: [0, 256], marginRight: [0, 256], marginBottom: [0, 256], marginLeft: [0, 256] };
  const [min, max] = limits[field] ?? [1, 3840];
  return <input {...common} type="number" min={min} max={max} step="1" />;
}

export default function WidgetsPageContent() {
  const { t, queueProjection } = usePanel();
  return <WidgetsPageView t={t} queues={queueProjection} />;
}
