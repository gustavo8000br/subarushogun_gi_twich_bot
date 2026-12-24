# OPS-31: owner decisions on the refund options (P-1..P-7)

[Português brasileiro](../../pt-BR/stories/OPS-31/owner-decisions-manual-refund.md)

`@po` recommendations for [ACs 42-50](story.md) (Draft). Nothing is decided: tick one box per block. The first option in each block is the recommended one. Screen and chat texts are examples, not yet delivered.

## Owner decisions: P-1

**In a manual refund queue, when do you decide whether to return the points?**

Example: Screen: you click "Complete" on @ana's service and a dialog opens: "Return @ana's points?".

- [ ] **Dialog on completion, with "Decide later"** (recommended). Reason: you decide on the spot without stalling the stream. Consequence: whatever you postpone goes to the pending list.
- [ ] **Dialog on completion, without "Decide later"**. Reason: nothing piles up. Consequence: you must answer after every service, even when busy.
- [ ] **No dialog; everything goes to the pending list**. Reason: the stream is not interrupted. Consequence: the list grows and must be reviewed later.
- [ ] **"Complete and return" and "Complete without returning" buttons on the row**. Reason: a single click. Consequence: a wrong click on "without returning" cannot be undone.

## Owner decisions: P-2

**In a manual queue, when someone leaves without being served (left, was removed, queue cleared), do the points also wait for your decision?**

Example: Chat: "!fila sair" from @ana, who was still waiting. Do the points come back on their own or wait for you?

- [ ] **Yes, everything waits; nothing is automatic** (recommended). Reason: "manual" means a single rule. Consequence: whoever left only gets the points once you decide.
- [ ] **No: anyone not served is refunded automatically**. Reason: protects the viewer most. Consequence: manual mode only applies to people who were served.
- [ ] **Only the viewer's own leave refunds automatically; the rest waits**. Reason: someone giving up is not kept waiting. Consequence: people can join and leave at no cost; two rules to remember.
- [ ] **Only clearing the queue refunds automatically; the rest waits**. Reason: avoids dozens of pending items at once. Consequence: clearing the queue returns points without asking.

## Owner decisions: P-3

**In a "no refund" queue, do people who were never served still get their points back, as today?**

Example: Screen: you remove @ana, never called, from the waiting list. Today those points are returned.

- [ ] **Yes; the label says "no refund after service"** (recommended). Reason: nothing that works today changes. Consequence: the label is a bit longer.
- [ ] **No: never refunds**. Reason: literal meaning of "no refund". Consequence: changes existing queues (contradicts AC 49) and the viewer pays without being served.
- [ ] **Refund only when you or a moderator remove the person; not when they leave**. Reason: giving up has a cost. Consequence: changes today's "!fila sair" behaviour (AC 49).
- [ ] **A per-queue switch for these refunds**. Reason: each streamer chooses. Consequence: one more setting on screen and more cases to test.

## Owner decisions: P-4

**In a manual queue, what does the viewer read in chat about the points?**

Example: Chat (example): "@ana, the streamer will decide about your points from Boss." and later "@ana, your Channel Points were returned."

- [ ] **A waiting notice, then the outcome (returned or not)** (recommended). Reason: the viewer knows what happened. Consequence: up to two extra messages per service; the queue's notice switch turns them off.
- [ ] **Only the outcome**. Reason: fewer chat messages. Consequence: until you decide, the viewer knows nothing.
- [ ] **Only when the points are returned**. Reason: no public refusal. Consequence: someone not refunded may keep waiting.
- [ ] **No message about points**. Reason: clean chat. Consequence: doubts turn into questions for you or the moderators.

## Owner decisions: P-5

**If you change the refund option with people in the queue, which rule applies to those still waiting?**

Example: Screen: the queue is on "no refund" and @ana is waiting; you switch to "manual" and save.

- [ ] **The new rule** (recommended). Reason: what the screen shows is what happens. Consequence: @ana joined under another rule; the save dialog shows how many are affected.
- [ ] **The rule in force when the person joined**. Reason: honours what was agreed on joining. Consequence: two rules coexist in one queue and the screen must show which applies to each.
- [ ] **You choose in the save dialog**. Reason: case-by-case control. Consequence: one more question and more development and testing.
- [ ] **Block the change while people are in the queue**. Reason: no ambiguity. Consequence: you must empty the queue to change the option.

## Owner decisions: P-6

**In an automatic queue, a member (for example a subscriber) is completed directly, without you having started the service. Refund?**

Example: Screen: @ana (subscriber) was called and you click "Complete" without clicking "Start".

- [ ] **Refund** (recommended). Reason: it is an automatic queue and the service ended. Consequence: an accidental "Complete" returns the points for good. Changes the `wait` default you set for S2 (O-3).
- [ ] **Wait for your decision (`wait`, current S2 default)**. Reason: keeps decision O-3. Consequence: a pending item appears even in the automatic queue.
- [ ] **No refund: you keep the points**. Reason: today's rule. Consequence: the member was served and misses the benefit.
- [ ] **Keep it configurable per queue, with "refund" as default**. Reason: each streamer adjusts. Consequence: one more setting on screen.

## Owner decisions: P-7

**Does the automatic day-7 refund of old queues (OPS-32) apply to manual and "no refund" queues?**

Example: Screen: the manual queue was reset with 3 pending items under "Old queues"; 7 days pass without a decision.

- [ ] **No; they stay pending unless you turn the refund on** (recommended). Reason: respects whoever chose not to refund automatically. Consequence: pending items may pile up; personal data retention must be defined by `@architect`.
- [ ] **Yes, refund on day 7 with notice on days 5 and 6**. Reason: nothing is forgotten. Consequence: returns points you may not have wanted to return.
- [ ] **On day 7, complete without refunding**. Reason: clears the list. Consequence: irreversible: those points can never be returned.
- [ ] **Follow the OPS-32 global setting (refund, keep or fulfill) for every queue**. Reason: a single rule. Consequence: the global setting may contradict the option chosen on the queue.
