# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Owner.** The single owner of Frens Ice Cream, working mostly on a desktop. Posts shifts, watches who has been offered and who has accepted, reviews workers' cancellation requests, manages the worker list (invite, edit, deactivate, reactivate), and checks attendance.
- **Worker.** On-call staff, working mostly on a phone. Receives shift offers, accepts or declines them, sees upcoming and past shifts, can ask to cancel an accepted shift, and keeps their own profile and documents up to date. At the shop, they time in and time out on the shared time station.

## Product Purpose

OnCall Hub fills Frens Ice Cream's on-call shifts without the owner chasing people one by one. The owner posts a shift once; the system offers it to workers in priority order until it is covered. Success means shifts get filled quickly and fairly, and both sides always know where a shift stands.

## Positioning

Built for one business, Frens Ice Cream, not a general scheduling product. Its core mechanism is a priority queue: each shift is offered to one eligible worker at a time, in queue order, skipping inactive workers, workers already asked, and workers with a clashing shift. A decline or timeout moves the offer to the next person. Accepting moves the worker to the back of the queue, as do 3 declines or timeouts in a row. If the owner cancels an accepted shift before it starts, the worker gets their old place back.

## Operating Context

- The owner works at a desk between other shop tasks. Workers check offers on their phones, often away from work, and need to answer quickly.
- All times are Philippine time (Asia/Manila).
- A shared tablet or phone at the shop runs the time station (`/time-station`). It has no sidebar and nobody stays signed in: each worker types their employee ID and password every time, and the screen clears for the next person. Because the device is shared, it never remembers an employee ID.
- Notifications in the app tell each side about offers, acceptances, declines, confirmations and cancellation requests.
- The owner adds workers by invitation; there is no public sign-up. Invitations, password resets and shift offers are sent by email. Two existing owner accounts sign in with Google.

## Capabilities and Constraints

- Owner: create and edit shifts, cancel shifts, see shift and offer status (including which workers accepted or are still pending) on a dashboard and calendar, approve or reject cancellation requests, invite, edit, deactivate and reactivate workers, view worker detail, and see attendance (the last 30 days on each worker's page and an "Attendance today" tile on the dashboard).
- Worker: accept or decline offers, view upcoming and past shifts, request cancellation of an accepted shift, edit profile details, photo and personal documents, and time in and out at the time station.
- Attendance: a worker can time in for an accepted shift from 30 minutes before it starts until it ends. Timing in after the start time marks them late. A worker who never times in by the end of the shift is a no-show, and one who timed in but not out by the end is missing a timeout. The time-out screen shows hours worked.
- Only database functions (`record_time_in`, `record_time_out`) write attendance. Nobody, owner included, can insert or edit attendance rows directly. Workers can read only their own records; owners read everyone's through `list_attendance` (`attendance.view.all` permission).
- A deactivated worker can no longer sign in or use the time station, and is skipped by the queue.
- Profile photos and documents are kept in private storage.
- Stack: Next.js (App Router) with Supabase for auth, database, row-level security and storage. Database changes go through SQL migrations.
- Terminology in the UI: "shift", "offer", "cancellation request", "worker", "owner", "time in", "time out".

## Brand Commitments

- Name shown in the app: "FRENS ICE CREAM"; product name "OnCall Hub".
- Logo files: `public/pictures2/oncallHubLogo.png`, `public/pictures2/logo_name.png`.

## Evidence on Hand

- Help documents in `public/documents/`: owner manual, worker manual, shift management, shift policies, worker management, and `guide-logs.pdf`.
- No testimonials, metrics or customer quotes exist; do not invent any.
- The Help & Support FAQ answers describe how the app actually works; new answers must come from the team, not be made up.

## Product Principles

1. Always show where a shift stands: offered to whom, accepted, declined or cancelled.
2. Make a worker's answer to an offer one quick, clear action on a phone.
3. Keep the queue fair and predictable; the UI should never suggest the owner is hand-picking when the queue decides.
4. Destructive or binding actions (cancel, decline, deactivate) get a clear confirmation, never a silent click.
5. Plain words over jargon; both users are busy, not technical.

## Accessibility & Inclusion

Target WCAG 2.1 AA across owner and worker pages, including colour contrast, readable text sizes on phones, keyboard use and screen-reader labels.
