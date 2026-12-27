# Route data format

A route is data plus one evaluation function, registered in `ROUTES` (`assets/js/engine.js`). Spain's remote-work route lives in `assets/js/data/route-es-dnv.js`.

- `SOURCES`: official sources (URL, publisher, short name). Every requirement, step, document and fact cites source keys.
- Values that change over time are **series** with a date of effect (`versioned.js`): `SMI_SERIES`, `UGE_FEE_SERIES`, `DEADLINE_SERIES`. The engine reads the value in force on the month the person plans to apply, and announces the next value 90 days ahead. Adding next year's minimum wage is one new row.
- `RULES`: the status of each rule, separate from the logic — `ai_prepared`, `source_checked` (date, by whom) or `lawyer_reviewed` (only with the lawyer's name, bar membership and date), plus `reviewBy`, the date the rule must be checked again. Tests reject a lawyer status without a name and date.
- `ROUTE`: requirements, the two filing paths (consulate / UGE-CE, each with its own documents, fees, deadlines), documents by profile, facts, limits.
- `RULES_VERSION` = engine version + date of last verification. A reviewer's decision or approval records it; when the rules change, the approval no longer covers the case.

Client facts have three states: declared by the client, confirmed by documents, checked by a reviewer. A change to a fact sends it back to "declared".
