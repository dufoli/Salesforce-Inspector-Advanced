# Release Notes
## Version 1.44

- Users without access to the Organization object (e.g. without View Setup and Configuration): the Org tab of the popup no longer crashes and shows the org Id it knows; the sandbox flag is guessed from the domain and cached instead of querying Organization again on every page; Data Transfer accepts such a target org when its domain is a sandbox one (`--name.sandbox.my.salesforce.com`, `.scratch.`, legacy `--name.csNN.`) and otherwise explains why it cannot check it
- Popup: the "Enable Logs" / "Disable Logs" user button is hidden when the user has no access to trace flags (e.g. `INVALID_TYPE: sObject type 'TraceFlag' is not supported` without View Setup and Configuration); a network error or an expired session no longer hides it
- Data Import: when the object list cannot be loaded, the object field shows why (no access to the Tooling API objects for a user without View Setup and Configuration, with a hint to choose the Enterprise or Bulk API, or the Salesforce error) instead of "Unknown object"; "Unknown object" is no longer shown while the list is loading
- Popup: the record of a Lightning page whose object name has 15 characters (e.g. `/lightning/r/ContentDocument/069.../view`) is detected again, instead of the object name being taken for its Id
- Apex Runner: long scripts (whose encoded text exceeds the URL limit) are executed with the SOAP Apex API instead of failing; "Delete all logs" lists all the logs, not only the first 2000; a favorite saved without a label is no longer cut at its first `:`; log sizes are no longer altered by the results filter
- Apex Runner tests: "Stop Unit Tests" really aborts the queued test classes (all of them, not only the first 25) and shows an error when it fails; a run already in progress is followed correctly; the end of a run is detected so "Run All Unit Tests" is available again; a run that cannot start shows its error instead of keeping the button disabled; the Coverage and Tests tabs are displayed when selected, without running tests first
- Apex Runner: Ctrl+Enter in the AI prompt no longer runs the script; a loop of executions can be stopped ("Stop loop") and running again replaces the loop instead of adding a second one; loading object descriptions (autocomplete) no longer starts extra log polling; the trace flag is set before the script runs so its log is the one opened; a failed log polling (handshake, expired session) shows an error instead of "Polling logs"; a failed jobs query no longer clears the logs
- Data Import with the Bulk API: records are sent in Bulk API 2.0 jobs one at a time, each job taking only the rows still Queued, so a finished import releases the page and no longer sends rows again; values are quoted as CSV (commas, quotes and line breaks), lookups by external Id use the Bulk syntax, empty cells set the field to null on update/upsert, and date/decimal formats of the options are applied; upsert sends the external Id field; results are matched to rows by Id or by the values sent instead of their position, and a job without any success no longer stays Processing; a failed job or request marks its rows Failed with the error; Cancel Queued aborts the running job and the records not processed can be resumed
- Data Import: with a custom date or datetime format, an empty value or a value not matching the format no longer stops the whole import (it is sent as is and Salesforce reports the error on that record), and characters such as `.` in the format are matched literally; the API type set in the pasted import options or chosen before pasting (Bulk, Tooling) is kept when the object is detected; import options without a valid `action` no longer clear the selected action; choosing Undelete before pasting data no longer fails, and after an import the result table is rebuilt correctly
- Data Import: a network error or an expired session during an import marks the batch rows as Failed and releases the page instead of leaving it busy; the "leave page" confirmation is active again for the next imports of the session; a column mapped or skipped by hand is no longer reset when object descriptions finish loading; pasted JSON accepts a single object and records without `attributes`, keeps `0` values instead of setting the field to null, quotes values as CSV, and shows an error instead of failing silently on invalid input
- Debug logs: the popup "Enable Logs", Apex Runner and Apex Code share the same trace flag handling. An active trace flag lasting long enough is kept; otherwise the trace flag of the user is extended (or created) with the debug level and the duration of the options. Apex Runner now uses the "Debug Log Debug Level" option instead of always `SFDC_DevConsole`, and shows an error instead of polling for logs when the trace flag cannot be set
- Org launcher: on first opening, the list also suggests the orgs you are logged in to, not only the orgs having settings in the extension
- Log viewer: the body of an Apex class is loaded once per log, selecting it again no longer queries it
- Log viewer: loading another log (upload) parses it from the start instead of showing an empty tree with the limits and classes of the previous log; logs with Windows line endings keep their tree structure; the Profiler, Flame graph and Ressource tabs no longer crash the page before the log is parsed and show the current log; searching text with special characters such as `(` or `?` no longer crashes or freezes the page; the Ressource tab no longer increases the durations of the Profiler and Flame graph each time it is displayed
- Log viewer: deferred and failed flow elements, and validation errors outside a validation rule, no longer break the tree or stop the parsing of the rest of the log; the DML rows column is filled; fatal errors show their message; the Callout filter applies to the Profiler; classes of a namespace and inner classes are listed with their real name and their code is loaded
- API errors: the Salesforce error message is shown when the response is not a list of errors (text, OAuth or Bulk API 2.0 errors) instead of only "HTTP error"; an expired session no longer fails with an empty message or a script error on pages reading raw text or XML (log body, Explore API); REST errors are logged in the console again, except where logging is disabled
- User info: a failed request (network error, expired session) is retried by the next caller instead of failing until the page is reloaded
- Sandbox detection: on the first opening of an org, the page waits for the sandbox check, so a sandbox is no longer shown with the production background; a failed check no longer raises an unhandled error
- OAuth login: when getting the access token fails, the page shows the error instead of staying blank, and the authorization code is removed from the URL so that a reload no longer sends it again
- OAuth login: when the access token of the External Client App has expired or was revoked, the extension uses the Salesforce session of the browser if you are logged in to the org, instead of failing until a new token is generated; the "Generate New Token" banner is shown only when no session works
- Explore API: a SOAP request answered successfully now shows its response instead of failing with a script error
- Data import and SOAP calls: a value containing ` xmlns=""` (e.g. an XML snippet in a text field) is no longer silently altered when sent to Salesforce
- Result table: the types of relationship columns (e.g. `CreatedBy.Name`) are no longer lost when the related object was being described at the same time, and finding the columns no longer hangs when a related object is not accessible
- Formula editor in Setup: the Copy button now copies the formula (it failed silently inside the Salesforce page), and shows "Copy failed" when the copy does not work
- Data Export: renaming or tagging a saved query no longer damages it in the history, which could leave the page blank on every opening (damaged entries are repaired)
- Data Export: clicking in "Filter Results" before running a query or after an error no longer blanks the page
- Data Export: a batch size of 0 or empty no longer freezes the tab, the export shows an error instead
- Data Export: "Format Query" no longer cuts the query at a character it does not know (e.g. `LAST_N_DAYS:30`, `-5`, `''`), can be undone, and does nothing on GraphQL queries
- Data Export: the autocomplete no longer fails after an operator following a function, e.g. `HAVING COUNT(Id) > `
- Data Export: Stop now cancels a GraphQL query, ends a Bulk query (the job is aborted in Salesforce and Run Export is enabled again) and stops a SOSL search without an "UNEXPECTED EXCEPTION"
- Data Export: Ctrl+Enter and F5 no longer start a second export while one is running, Ctrl+Enter in the "Generate with AI" window no longer runs the query, and Ctrl+Enter with the suggestion list open runs the query instead of inserting the suggestion (also in Apex Runner and the other editors)
- Data Export: Query Plan removes the comments of the query as the export does, and shows its result after a failed export
- Data Export: comments after an empty string (`''`) are removed before running the query
- Data Export: suggested values containing a quote (e.g. `O'Brien`) are escaped; `LinkedEntity.Type` suggests object names; after a condition written without spaces (`Amount>5`) the suggestions are AND/OR instead of operators
- Data Export: copying a large unfiltered result no longer builds an HTML table of all the records (only up to 1000 records)
- Data Export: "Download Results" of a Bulk query downloads all the result pages, it only got the first one on large results
- Data Export: a query with batch parameters (`$1`) runs its batches one after the other; the status shows the progress by batch and the total of all batches, and Run Export stays disabled until the last batch; Stop ends the export between two batches or two result pages, and editing the query while it runs no longer changes the remaining batches
- Data Export: GraphQL shows the values of the fields instead of `{value: ...}` objects, child relationships like subqueries, supports `uiapi { aggregate { ... } }` queries, and shows the GraphQL errors of an invalid query (keeping the records of the previous batches), and in the status the errors of a partial result
- Security: the `state` URL parameter only selects the org when it comes with an OAuth authorization code, so a link can no longer run a page against another org than the one of its `host` parameter

## Version 1.43

- Popup user tab: "Enable Logs" now checks for an active trace flag on the user and shows "Disable Logs" instead (tooltip gives log type, debug level and expiration); clicking it deletes the active trace flags. The button state is refreshed after enabling, and when another user is selected

- Editor (SOQL/SOSL/GraphQL, Apex, formulas): fix GraphQL camelCase keywords (`totalCount`, `orderBy`...) not highlighted; Tab without selection now moves the caret after the inserted spaces; Tab/Shift+Tab with the caret at the end of a line no longer indents the next line; redo with Ctrl+Shift+Z, undo/redo with Cmd on macOS and with Caps Lock on; Backspace removes a whole indentation level on the first line too; suggestions can be shown with the caret at the start of the text or in an empty editor; Ctrl/Cmd shortcuts (copy, select all...) no longer open the suggestions; an escaped backslash before a quote no longer prevents closing the string; the editor no longer keeps refreshing its page after being removed (e.g. formula editor toggled off)
- Result table: fix the inline edit of a record applied to the wrong line after sorting and filtering the results (the edit followed the line position instead of the record); "Copy Id", "Abort Job" and "Download File" of the cell menu no longer act on another record after a sort or a filter
- Popup: new "Apex Code & Coverage" button (shortcut `c`) opening the Apex Code page, replacing the "Open Apex Code" button of Apex Runner. The Formula Helper button (shortcut `y`) and its keyboard command are removed: the formula editor is now used directly on the Setup page of formula fields and validation rules
- Flow: fix the popup "Where it is used" button showing what the flow references instead of the flows that use it. The Dependencies page now keeps the direction (`direction=parent|child`) in its URL, and shows a loading panel in the results area while searching, with a progress bar and percentage while flows are scanned for subflow calls (the progress percentage computed for the header was never displayed). Flow dependencies now also find flows called from an Action element or a screen action (`actionType` flow), not only from Subflow elements; flows are scanned again once after the update. Expanding an item with its chevron now follows the search direction (components using it after "Get Parent Dependencies", components it uses after "Get Child Dependencies") instead of always showing what it uses, and also finds the flow calls between flows
- Dependencies: fix the page freezing when expanding both components of a cycle (e.g. two Apex classes using each other), the component then being marked as cyclic; a component already expanded elsewhere in the tree can be expanded again instead of showing nothing; a flow whose metadata cannot be read no longer stops the flow scan; fix the search failing with a backslash and matching `%`/`_` as wildcards; fix the links of custom fields of standard objects and of validation rules, buttons/links and layouts; custom fields are shown with their object (`Object.Field__c`); package.xml uses the current API version, gives custom fields as `Object.Field__c` and skips unknown types
- Formula Helper: new "Salesforce Inspector Advanced Editor" toggle (off by default, state remembered) above the formula textarea of formula fields and validation rules in Setup, replacing it with the Formula Helper editor (syntax highlighting, Ctrl+Space autocompletion of fields, functions and operators, Problems panel, Format, AI generation) kept in sync with the native textarea, so Check Syntax, Insert Field and Save keep working. The autocompletion now also suggests lookup relationships (e.g. `Account` on Contact, next to `AccountId`); picking one inserts `Account.` and lists the related object's fields.
- Org launcher: the extension toolbar button now opens a menu of saved orgs, with a search box, to open the login page of an org in one click. An org saves its URL (Lightning, Visualforce and Setup URLs are converted to the My Domain URL), a name and an optional username prefilled on the login page; passwords are never stored. The current tab org is prefilled when adding one. Each org has an options button opening the options page for this org, and the "Options" link of this menu opens it for the current tab org. The favicon color and the External Client App consumer key of an org can be set when adding or editing it. Each org can have a landing page (Home, Setup or a custom path), be opened in a new window (Shift+click) or a private window (Alt+click), and its username is copied by clicking it. The org of the current tab is shown first. Orgs are reordered by drag and drop. At the first opening, the list is filled with the orgs already used with the extension (with settings saved by it, e.g. session, consumer key, favicon or debug log level)
- Org analyzer: new "Limits & Operations" category (org limits and storage used at 70%+, user/permission set/package licenses near saturation or expiring within 60 days, failing async Apex jobs, scheduled jobs in error, many paused flow interviews) and new rules: Security Health Check score and risky settings, logins with TLS 1.0/1.1, elevated permissions (Modify All Data, View All Data, ...) granted by permission sets, custom objects with a public default sharing, org-wide code coverage below 75%, inactive Apex triggers, objects with several Apex triggers, triggers/Visualforce/Aura/LWC on an old API version, flows close to the 50 versions limit and inactive validation rules. "Apex Class with poor code coverage" now ranks triggers without coverage as critical (they block deployments) and coverage below 50% as high. The rules list can be folded (accordion, folded automatically when the analysis starts) and the page scrolls down to the results when the rules are unfolded
- Log viewer: the Apex tab lists the code of an anonymous Apex run (from the top of its log) as "Anonymous Apex", selected by default, with its executed lines highlighted like an Apex class
- Log viewer: new "Limits" tab showing the governor limit usage of the log (per namespace, and test limits apart) with value, percent and a colored progress bar (orange from 50%, red from 80%); fix the log parsing failing on test logs with a `TESTING_LIMITS` block
- Apex code: new "Edit" button to edit the code of a class or trigger in the syntax highlighting editor, with the Apex autocomplete of Apex Runner, and save it (Save or Ctrl+S) like the Developer Console, with the compile errors listed and linked to their line, and a warning when someone else modified the code since it was opened (saving Apex is not allowed in production orgs)
- Apex runner and Apex code: the autocomplete suggests the variables visible at the caret (local variables, parameters, loop and catch variables) and the members of the enclosing classes, and after a dot the members of what precedes it: fields, properties, methods with their parameters, inner classes and enum values of Apex classes (static members after a class name, public ones only outside the class, inherited ones included), fields and relationships of sObjects (e.g. `acc.Owner.`), methods of lists, maps and sets; `this.` and `super.` are supported. The code of an Apex class is queried once, when its members are first needed, instead of on each keystroke. A selected member no longer replaces the variable before the dot
- Apex code: new "Debug logs" checkbox to enable the debug logs of the current user before a test run, and open the log of each test class from its results
- Popup: refresh the popup once the OAuth authentication is finished, without reopening it
- Data export: fix the "Stop" button pushed off screen when the status and performance info are too long (e.g. a query returning many batches); the performance info now moves below the status [issue 351](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/351)
- Org analyzer: fix rules with a long name (e.g. "Apex trigger with SOQL/DML instead of service class") hiding their high API usage icon and overflowing into the next column; the name now wraps

## Version 1.42

- Apex code: new page to view the code of an Apex class or trigger with syntax highlighting and each line colored by its code coverage (green covered, red not covered), for the whole org or for the last tests run from the page. Pick test classes to run (only the test classes of the org are listed, managed packages optionally, and the classes already covering the code are suggested), save the tests to run as named test sets (e.g. one per module) and load them back, see their results (all or failed only), rerun only the failed test methods and jump to a stack trace line. Opened from "Open Apex Code" in Apex Runner, "View Code & Coverage" in the menu of an Apex class or trigger Id in results tables, and in the popup on the Setup page of a class or trigger
- Apex runner: rename "Run Unit Tests" to "Run All Unit Tests", and show the Apex class Id in the Tests and Coverage tabs to open its code
- Popup: fix the current record not detected on many pages: Setup pages (`salesforce-setup.com`, `?address=` parameter, Object Manager), Flow Builder (flow version instead of flow definition), `/lightning/r/<Id>/view`, object home pages, Experience Cloud sites and builder, enhanced Visualforce domains, MCAS proxy, Hyperforce China Lightning, and record Ids without `0000` (large orgs). Invalid Ids from the `id` parameter are now ignored
- Log viewer: fix the log not displayed when a `SOQL_EXECUTE_EXPLAIN` line has an unexpected format, and the Apex class code being fetched before the log was parsed
- Editor: fix the highlighting of empty strings (`''`) and strings ending with an escaped backslash, which colored the following code as a string
- Data transfer: new page to copy records, with their related records, to a sandbox for debugging, without writing SOQL. Pick a start object and a filter (e.g. `Id = '001...'`), check the related objects to copy in a tree of child relationships (e.g. an Account's Contacts and Opportunities, then the Opportunity Products), and uncheck fields if needed: all the fields which exist and are createable in both orgs are copied. Records are inserted in an order computed from their lookups, lookups between copied records point to the new records, and lookups which cannot be set at insert (e.g. `Account.ParentId`, cycles) are set by an update afterwards. Lookups to records not copied are listed with a choice: leave empty, keep the production Id (full or partial sandbox) or copy these records too; users, queues and record types keep their Id. "Match by" upserts an object on an external ID field instead of inserting it, and "Updates the previous copies" updates the records copied to the same sandbox by a previous run. The target org must be a sandbox. Also opened with the "Send to Sandbox" button of Data Export, which checks the subqueries' relationships, and with "Copy to Sandbox" in the popup on a record page. Stop, Retry Failed, Copy Results and saved transfers
- Data import: relationship columns, standard (`Account`, `Owner`) or custom (`Lookup__r`), are skipped automatically since they cannot be imported, e.g. the `Account` column exported next to `Account.External_ID__c`, or a nested object from a JSON paste; external ID columns (`Account.External_ID__c`, `Lookup__r:Object__c:Field__c`) are unaffected
- Data import: rename the "Copy Options" button to "Copy Import Settings", with a tooltip listing what is copied and how to reuse it
- Apex runner: inside an inline SOQL query (`[SELECT ... FROM ...]`), suggest objects after `FROM` (child relationships in sub-queries) and the queried object's fields elsewhere, following relationship paths (e.g. `Account.Owner.`); bind variables (`:var`) keep Apex suggestions
- Metadata retrieve: on orgs with source tracking (scratch orgs, sandboxes), add a "Recent changes" search (default) based on `SourceMember`, where the metadata type can be "All" and each result shows whether it was created, modified or deleted; other orgs keep the "All metadata" search only
- Metadata retrieve: add a Folder filter (contains, with autosuggest of the org's folders) in "All metadata" search when a foldered type (reports, dashboards, documents, email templates) is selected; only matching folders are listed, which saves API calls
- Org analyzer: group rules needing many API calls (field analysis, Apex source scanning) under a "High API usage" section with a warning icon, and no longer query every object's fields when no field rule is selected
- Org analyzer: add a "Flow with old API Version" rule (active, non-managed flows below API 50, Process Builders excluded)
- Org analyzer: add a rule filter on results, combinable with the priority filter, and fix the "All priorities" option which hid every result
- Org analyzer: fix the "Entity with too many validation rules" rule, whose query failed after the first batch (`EntityDefinition does not support queryMore()`) and silently counted only part of the validation rules
- Org analyzer: fix the Connected App query, which requested non-existent `OAuthScopes`/`Permissions` fields and silently disabled every Connected App rule; the admin pre-authorization rules now count the profiles/permission sets granted access to the app
- Org analyzer: fix the "Connected App is used but not installed" rule, whose `AppMenuItem` query used a non-existent `ConnectedApplication` relationship; it no longer flags every used app when the installed apps can't be retrieved
- Org analyzer: each result links to the Setup page where it is fixed (object validation rules/fields/triggers, Apex class, connected app, user, Migrate to Flow tool, Flow Builder, ...)
- Org analyzer: a rule whose query fails now shows a "Rule failed" result with the error instead of silently returning nothing
- Org analyzer: rules grouped by category with a per-category checkbox, a tooltip describing each rule and its threshold, and a selection remembered between sessions; the high API usage warning is only shown when such a rule is selected
- Org analyzer: results colored by priority with named priorities (Critical to Info), a clickable summary of results per priority, and the number of API requests used by the analysis
- Org analyzer: fix the "Analyze org" button disappearing after filtering the results, and the options link opening without the org host
- Results table (data export, inspect, org analyzer): cells containing an http(s) URL show an icon to open it in a new tab
- Org analyzer: fix the "Workflow Rule to migrate to Flow" rule, whose query filtered on a non-existent `Active` field and never returned anything; it now reports every non-managed Workflow Rule, active or not (the active flag isn't queryable in bulk)
- Editor (data export, apex runner, formula helper): the "Auto-select first suggestion" option is renamed "Editor suggestions on Ctrl+Space only, first one pre-selected" and moved to the User Experience tab; when enabled, typing no longer opens the suggestion list (Ctrl+Space does), the first suggestion is pre-selected and the list closes once a suggestion is picked. Apex runner and formula helper now follow this option instead of always pre-selecting the first suggestion

## Version 1.41

- Apex runner: add AI-generated Apex scripts, same as the existing SOQL generation in Data Export. Type `@` in the prompt to reference an Apex class or a Salesforce object by name, and the AI gets that class's source or that object's fields as context. Adds a "GenerateApex" prompt template for the AgentForce provider
- Metadata retrieve: reworked into a tabbed layout with a new search tool to find metadata by who last modified it, by date, by name or by type, so you can select exactly what you need. You can still download the metadata or a package.xml for the sf CLI  [issue 324](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/324)
- Metadata retrieve: show a warning instead of failing the whole load when Translations are disabled on the org
- Streaming: add "Real-Time event" as a Subscribe event type, listing entities with Real-Time Event Monitoring enabled (`RealTimeEvent` object) and subscribing to their `/event/<EntityName>` channel
- Streaming: Monitor tab adds start/end date filters, restricting shown events to a `CreatedDate` range
- Streaming: add a "Graphic" tab showing received events as a flame-graph timeline, reusing the flame-chart engine already used by the Apex log profiler
- Apex runner: replace the native "Resume polling?" confirm dialog with an in-app popup, so resuming log polling works even when the apex runner tab isn't the active/focused tab
- Org analyzer: fix the Process Builder rule's SOQL, which filtered on the wrong `ProcessType` and never matched any process, fix the record-triggered flow count, which relied on Flow tooling-API fields that don't hold that data; now resolved via `FlowDefinitionView`  [issue 328](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/328)
- Org analyzer: shorten a few rule names that were too long to display properly
- Dependency viewer: fix the component search autocomplete occasionally showing stale results when typing fast triggered overlapping searches [issue 327](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/327)
- Popup: fix "Objects"/"Users" search crashing and showing no results when the org has entities missing a name or label, and fix the entity list sometimes rendering before all pages had finished loading [issue 318](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/318)
- data export: fix RecordType.Name value suggestions filtering on the top-level query's object instead of the actual parent object when RecordType is reached via a subquery or a linked/lookup field [issue 326](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/326)
- data export: add "Auto-select first suggestion" option (Options > Data Export, disabled by default) to automatically highlight the first suggestion when the autocomplete list is displayed or refreshed, so it can be picked with Enter/Tab without navigating first
- Flow builder: move the "Where it is used", "Version Details" and "Clear old flow versions" links out of the injected page header and into simple popup buttons next to "Analyze Flow" and "Describe Flow with AI", so they no longer clutter the Flow Builder page [issue 186](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/186)
- fix: revert default API version back to 67 (68 was rolled back) for [issue 323](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/323) [issue 322](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/322)
- write a lot of documentation on tools : streaming, org analyzer, flow analyzer, dependency, formula helper, metadata...
- write doc about main improvement : sort and filter on export, popup search filter, clone user, login incognito, reset password, bulk api support.
- Popup: fix context not refreshed when switching between object list view 

## Version 1.40

- add Formula Helper: a new standalone tool for writing Salesforce formulas, with syntax highlighting, line numbers, field/object/function autocompletion, real-time client-side error checks (unmatched parentheses, missing/misplaced commas, function arity), and one-click formatting.  [issue 218](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/218)
- data export/import/inspect: single click on a non-Id result cell now copies its value to the clipboard (double click still enters inline edit mode). [issue 263](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/263)
- inspect: search box now also matches formula/roll-up summary definitions and adds a "Stored field" keyword to find plain (non-formula, non-roll-up) fields. [issue 279](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/279)
- popup: add filter checkboxes (Include inactive/portal users, Object schema/Records, Flows/Profiles/Permission Sets/Communities/Apex classes) to the Objects, Users and Shortcuts quick search boxes. [issue 310](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/310)
- metadata retrieve: add Download Translations (CustomObjectTranslation + global Translations for custom labels/tabs/etc.) for a selected language, similar to Workbench's translation download. [issue 294](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/294)
- data export: fix Date field values shifted by one day when a custom Date Format is set, caused by applying timezone conversion to date-only fields. [issue 312](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/312)
- editor: fix auto-close of parentheses, brackets and quotes duplicating characters instead of typing over an existing matching one or on closing character.  [issue 311](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/311)
- dependency viewer: fix hidden suggestion for flow
- cache: add a cache for flow dependencies [issue 308](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/308)
- popup: fix bug which prevent popup close and popup's icon click on popup close it [issue 287](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/287)
- data export: fix result table column order for subquery fields not following the query's field order
- data export: add keyword/object/field autocompletion and syntax highlighting for GraphQL queries [issue 185](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/185)
- data export/apex runner: fix history entries crashing when loaded from an older storage format [issue 307](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/307)
- data export: suggest on recordType is filter by object type [issue 305](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/305)

## Version 1.39

- data export: Query history and saved queries revamped: rename, tags, sorting, direct editing of saved queries [issue 272](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/272)
- data export: copy to clipboard for excel provide html for jira, word and many others.
- options: content now scrolls properly when it exceeds viewport height [issue 288](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/288) by @DanielSenaDev
- data export: fix Empty comment followed by a query causes MALFORMED_QUERY [issue 284](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/284)
- data import: fix bulk api on import.
- data import: if import failed, you can edit failed before retry
- data export: support bulk api [issue 276](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/276)
- data export: fix column sorting (number) [issue 283](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/283)
- data export: Fix autocomplete inside `IN (SELECT ...)` subqueries. [issue 296](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/296) by @benkean
- popup: Fix User cloning when formula or other non-updateable fields are present by using User describe metadata to select fields for create and update requests. [issue 290](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/290) by @benkean
- popup: Allow a cloned User's email address to differ from its username. by @benkean
- popup: Fix opening recently viewed records from the Users and Shortcuts search tabs. [issue 297](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/297) by @benkean
- interface: fix extension icon click to link to options page [issue 300](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/300)
- data export: Hide additional Object columns by default [issue 292](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/292)
- dependency : switch from table to hierarchy [issue 277](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/277)

### Tests

- Grant the test permission set explicit read access to the tested objects and permission-set-controlled fields, including the Account Shipping address compound field.
- Derive browser-test expectations for optional State/Country picklist fields, Account Type values, and feature-specific objects from the org describe response.
- Update query-history assertions for the stored API type and automatic object tags.


## Version 1.38

### Inspect
- **Field Usage Analysis**: New feature to analyze field usage across your Salesforce org. View the percentage of records that have values populated for each field, helping you identify unused or underutilized fields. Accessible via the "Show field usage" option in the object actions menu. [issue 268](https://github.com/dufoli/Salesforce-Inspector-Advanced/268)
- **Polymorphic Field Types Display**: Improved display of polymorphic reference fields in the Type column. When a field references multiple object types, only the first 3 types are shown initially with a clickable "...(X more)" link to expand and view all remaining types. This makes the interface cleaner and easier to read when dealing with fields that reference many object types.

### Flow Analyzer
New comprehensive tool to analyze and optimize Salesforce Flows. Accessible via the "Analyze Flow" button when viewing a Flow in Flow Builder. The analyzer scans flow metadata for potential issues across multiple categories:

- **Performance Issues**: 
  - DML operations in loops (Get/Update/Create/Delete Record)
  - Action calls within loops
  - Get Record elements retrieving all fields instead of specific fields
  
- **Best Practices**: 
  - Missing flow descriptions
  - Unused variables
  - Unconnected elements
  - Copy API names (should use labels)
  - Not using Auto Layout
  
- **Security & Reliability**: 
  - Hardcoded IDs and URLs
  - Missing fault paths
  - Missing null handlers
  - Unsafe running context configurations
  
- **Maintainability**: 
  - High cyclomatic complexity
  - Flow naming convention violations
  - Old API versions in use
  - Too many flow versions
  
- **Logic Issues**: 
  - Recursive after update triggers
  - Same record field updates

Results are displayed with severity levels (error, warning, info) and include actionable recommendations to help maintain secure, performant, and reliable Flow automations. [issue 251](https://github.com/dufoli/Salesforce-Inspector-Advanced/251)

### Org Analyzer
Expanded with many new detection rules to help identify potential issues and optimization opportunities:

- **Unused Resources**: 
  - Custom fields with no references (flow, Apex, layout) and no data
  
- **Code Quality**: 
  - Too many validation rules per object
  - Too many triggers per object
  - SOQL queries in loops
  - DML operations in loops
  - Hardcoded IDs in code instead of custom labels
  - SOQL injection vulnerabilities (missing escape on parameters)
  - Apex classes without explicit sharing model
  - Apex triggers containing logic, SOQL, or DML instead of delegating to service classes
  - Unreferenced Apex classes (excluding REST Apex)
  - Batchable, Queueable, or Schedulable classes without jobs in the last 365 days
  
- **Flow Management**: 
  - Flows with too many versions
  - Flows using old API versions
  
- **Migration Opportunities**: 
  - Process Builder or Workflow Rules that should be migrated to Flow
  - Visualforce pages or Lightning Components that should be migrated to LWC
  
- **Security & Access Management**: 
  - Too many system administrators
  - Role Hierarchy with too many levels
  - Users without login activity for extended periods or never logged in
  - Connected Apps with admin pre-authorized users having too many permissions
  - Connected Apps with admin pre-authorized users without proper permissions

### Metadata
- **Package.xml Generation**: Upload metadata files and automatically generate a `package.xml` file, streamlining the process of creating deployment packages.

### Editor
- **Suggestion Positioning**: Improved positioning of code suggestions to better align with the cursor and provide a more intuitive editing experience.

### Options
- **Favicon Color Picker**: New color picker in the options page to customize the favicon color for your Salesforce environment and extension, making it easier to visually distinguish between different orgs.
- **CSS Scroll** – Fix Options page layout to allow vertical scrolling when content exceeds viewport height.

### Popup
- **Clone User**: New functionality to clone user records directly from the popup interface, simplifying user management tasks.
  

## Version 1.37
- Security: switch to oauth 2 web service flow with PKCE over external client app  [issue 254](https://github.com/dufoli/Salesforce-Inspector-Advanced/254) / [issue 265](https://github.com/dufoli/Salesforce-Inspector-Advanced/265) / [issue 255](https://github.com/dufoli/Salesforce-Inspector-Advanced/255)
- Security : wizard to help on creation of external client app with new [documentation](https://dufoli.github.io/Salesforce-Inspector-Advanced/how-to/#use-sf-inspector-with-an-external-client-app)
- AI: support agentforce, chatgpt, mystral and claude api to analyse flow and generate SOQL [issue 258](https://github.com/dufoli/Salesforce-Inspector-Advanced/258) / [issue 128](https://github.com/dufoli/Salesforce-Inspector-Advanced/128) / [issue 213](https://github.com/dufoli/Salesforce-Inspector-Advanced/213)
- Data import : support hard delete  [issue 129](https://github.com/dufoli/Salesforce-Inspector-Advanced/129)
- Data import : support Bulk API [issue267](https://github.com/dufoli/Salesforce-Inspector-Advanced/267)
- Metadata: automatic download produce zip file and not csv and add metadataStatus json file [issue 262](https://github.com/dufoli/Salesforce-Inspector-Advanced/262)
- Add a report bug button on popup [issue 264](https://github.com/dufoli/Salesforce-Inspector-Advanced/264)
- Data export: fix filter operator behaviour with null
- Data export: fix filter operator behaviour with picklist suggestion

## Version 1.36.2
- data export: fix performance freeze with in keyword for suggestion
- data export: fix performance freeze by limiting colored syntax in query
- connected app: switch to production conecteed app client id
- data export: allow to set value on cell even if empty
- editor :make selected suggestion more visible
 
## Version 1.36.1
- data export: fix filter null which make sort not possible sometimes
- data export: fix suggestion of values whithout any input
- data export: fix do not suggest field when IN keyword is used with subquery
- data export: fix remove address from auto complete whereas it is removed from suggestion

## Version 1.36
- Org Analyzer: Detect vulnerabilities and bad practices in your Salesforce org using customizable rules. Get actionable insights to improve security and maintainability. [issue 225](https://github.com/dufoli/Salesforce-Inspector-Advanced/225)
- Data-export: Sort column by clicking on icon on header. [issue 248](https://github.com/dufoli/Salesforce-Inspector-Advanced/248)
- Data-export: Advanced filtering on column: Filter non-queryable fields (e.g., "Description not empty") with intuitive operators for precise data extraction.
- Apex runner: Open log when script is execute with success [issue 247](https://github.com/dufoli/Salesforce-Inspector-Advanced/247)
- Performance: Fix freeze on data export when a huge list in "IN" operator is provide
- Editor: Fix missing picklist value suggestion when standard list have no label (example: Location in ApexLog)
- Editor: fix a bug with editor do not align with textarea
- Fix client identification
- Security: check args of page
- Log: Fix missing log analyzed for unit test by parsing remaining log after first code unit
- Fix [issue 244](https://github.com/dufoli/Salesforce-Inspector-Advanced/244) access_token callback param by @ethpsantos in https://github.com/dufoli/Salesforce-Inspector-Advanced/pull/245
  
## Version 1.35.3
- History box: revert merge of history and saved query combobox
- Log: fix log View doesn't load consistently from the Apex Execute page. [issue 243](https://github.com/dufoli/Salesforce-Inspector-Advanced/243)
## Version 1.35.2
- Data export: Fix delete records button and csv serialize when option is displayed
- popup: Fix first time use of enable log on user
## Version 1.35.1
- Metadata: Fix download metadata [issue 240](https://github.com/dufoli/Salesforce-Inspector-Advanced/240)
- Inspect: Fix name field when no name field found
## Version 1.35
- Apex runner: add Duration column on logs table
- Data export: Fix infinite increase of width of column in table [issue 239](https://github.com/dufoli/Salesforce-Inspector-Advanced/239)
- Data export / Apex runner: Autosuggestion box for history, template and saved query in data export and apex runner [issue 234](https://github.com/dufoli/Salesforce-Inspector-Advanced/234)
- Project cleaning: split each component on dedicated file
- Shortcut : Search in validation rule error message [issue 235](https://github.com/dufoli/Salesforce-Inspector-Advanced/235)
- Data export: Add include, exclude keyword suggestions on soql [issue 233](https://github.com/dufoli/Salesforce-Inspector-Advanced/233)

## Version 1.34
- Log: Clear old apexlog button, run unit test [issue 227](https://github.com/dufoli/Salesforce-Inspector-Advanced/227)
- Log: Launch unit test, see result and code coverage, highlight in red if less than 75% [issue 116](https://github.com/dufoli/Salesforce-Inspector-Advanced/116)
- Log: Improve performance with calcul only on viewport of log and link on apex line number [issue 57]https://github.com/dufoli/Salesforce-Inspector-Advanced/(57)
- Popup: Fix unable to close pop out window once opened [issue 210](https://github.com/dufoli/Salesforce-Inspector-Advanced/210)
- Log: Scroll vertically on search [issue 229](https://github.com/dufoli/Salesforce-Inspector-Advanced/229)
- SOQL support improvement: Polymorphic fields typeof and type, in suggestion, subquery suggestion [issue 231](https://github.com/dufoli/Salesforce-Inspector-Advanced/231)
- Data Export: Edit a cell on then "apply all" action on data export display delete button on import instead of update [issue 232](https://github.com/dufoli/Salesforce-Inspector-Advanced/232)
- Inspect: Allow Go back from Show all data screen [issue 162](https://github.com/dufoli/Salesforce-Inspector-Advanced/162)

## Version 1.33
- Popup > user: enable lwc debug [issue 220](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/220)
- Popup: data export on report create a SOQL with same column (in Beta) [issue 216](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/216)
- Data export: use local culture for timezone [issue 212](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/212)
- Shortcut: include experience cloud site list [issue 70](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/70)
- Data export: make parameter button more visible, make some column not editable, hide menu on aggregate result [issue 214](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/214)
- Log: apex class view: display line number and color in green line with logs, click on apex view log go to raw log [issue 221](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/221)
- Popup: Resize popup bug if mouse is too fast [issue 150](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/150)
- Option: Auto suggestion box on csv separator, date format, datetime format, decimal format [issue 223](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/223)
- Popup: Add button to export listview data in popup [issue 215](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/215)

## Version 1.32
- Import: Fixed metadata relationship by setting string type.
- Import: Fixed import of JSON.
- Import: Fixed metadata relation import.
- Editor: Permit naviguation with up and down arrow when no suggestions are shown.
- Editor: Added undo and redo functionality with ctrl+z and ctrl+y.
- Inspect: Fixed filter on object with summary field.
- Data Export: Added support for keywords in suggestions.
- Data Export: Added bulk update with fixed value functionality.
- Data export: Clean query from common mistakes on export.
- Data Export: Fixed batch size number on query with parameters.
- User: Added reset password functionality.
- Log: Linked on click in flame chart or profiler to log line.
- Log: Added Apex view to display related logs to an Apex class line.
- Log: Added Ressource view to list SOQL, SOSL, DML and callout with count
- Security: Identified client Salesforce Inspector Advanced in logs.
- Security: Fixed potential SOQL injection and XSS vulnerabilities.
- Security: Restricted access to resources in the manifest.

## Version 1.31
> [!IMPORTANT]
> Fix :bug: long-time connection issue with yellow message to reconnect [issue 203](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/203) and [issue 197](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/197)

- Flamechart: migrate to flamechart js with zoom possibility from https://github.com/pyatyispyatil/flame-chart-js (MIT licence) and improve a lot the log-parser to get more info and migrate to use the new flamechart.
- login as incognito [issue 209](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/209) and [issue 202](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/202)
- SOQL: Remove duplicate columns and technical columns completely [issue 201](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/201)
- Delete button should only forward Id and type to avoid skipping unnecessary columns [issue 205](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/205)
- Access to Flow Trigger Explorer in shortcut [issue 208](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/208)

## Version 1.30.1
- api explorer: mesure time, store small response in history, http header and body type support, add template : bulk api, chatter api, report api, platform event channel, platform event channel member. [issue 194](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/194)
- update to 62 api version
- enable on flow debug and experince builder
- fix log parsing infinite loop and more readable duration
- apex runner : fix bug with error remain sometimes and wrong log displayed
- fix auto suggest data export who delete some text [issue 192](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/192)
- fix a toggle menu null ref
- fix warning missing key on array

## Version 1.30
- Share date format option for import and export [issue 166](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/166)
- Fix token generation issue and display message on popup if failed [issue 165](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/165)
- Save all button on data export [issue 174](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/174)
- Retry system for token before hard failing [issue 172](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/172)
- Fix edit and menu which disappear on scroll by keeping state of cells with scroll or loading data [issue 178](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/178)
- Get all tokens if other window refresh token [issue 180](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/180) and [issue 83](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/83)
- Support Graphql in data export [issue 109](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/109)
- Ability to load a range of data as parameter of query [issue 169](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/169)
- button on flow to know where the flow is used (subflow, flexipage, quick action) [issue 157](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/157)
- Improved quote management close to editor by @Dufgui [issue 61](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/61)
- API explorer: add template, history and saved request and display format according data [issue 171](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/171)
- streaming: format json and filter result and download button [issue 114](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/114)

## Version 1.29
- fix name in saved queries [issue 159](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/159)
- make shortcut editable [issue 161](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/161)
- fix inline edit on data export [issue 158](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/158)
- fix plateform event link on popup objects tab [issue 155](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/155)
- add gear link to option from each page [issue 152](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/152)
- export option : skip technical column and date format [issue 151](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/151)
- fix copy record id [issue 143](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/143)


## Version 1.28

- Fields() do not handle metadata and address field [issue 130](https://github.com/dufoli/Salesforce-Inspector-Advanced/pull/130)
- Explore api: new ux  [issue 84](https://github.com/dufoli/Salesforce-Inspector-Advanced/pull/84)
- Flamgraph on other mesures (SOQL, Heap,...) [issue 139](https://github.com/dufoli/Salesforce-Inspector-Advanced/pull/139)
- Suggestion on data export edit [issue 126](https://github.com/dufoli/Salesforce-Inspector-Advanced/pull/126)
- Custom Favicon for Salesforce environment and extension [issue 138](https://github.com/dufoli/Salesforce-Inspector-Advanced/pull/138)
- Add roll up summary info [issue 125](https://github.com/dufoli/Salesforce-Inspector-Advanced/pull/125)
- Shortcut insid screen instead of popup [issue 141](https://github.com/dufoli/Salesforce-Inspector-Advanced/pull/141)
- Default action [issue 140](https://github.com/dufoli/Salesforce-Inspector-Advanced/pull/140)
- Import guess sobject based on id prefix if no type column [issue 135](https://github.com/dufoli/Salesforce-Inspector-Advanced/pull/135)
- Data export: select child object field remove parent (exemple: RecordType.Dev => DeveloperName = remove recordType)
- Data export : Fix __r must display all custom relationship
- Data export : field in subquery failed to suggest
- Data export, inspect: select value picklist value if already a value selected will failed to update and need to erase a letter to make it working
- Data export, apex runner: , column width grow exponentially during lateral scroll


## Version 1.27

> [!IMPORTANT]
> New plateform event Manager
> A Streaming tool to manage plateform event, push topic, generic event, change data capture is available with new features:
> - Subscribe and monitor event
> - Register channel and plateform event
> - Publish an event with payload

- Icon menu in popup
- Plateform event Manager [issue 15](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/15)
- Show diff cells in blue when 2 rows displayed [issue 48](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/48)
- Review profiler to be more readable [issue 105](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/105)
- Profiler: add flame chart [issue 115](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/115)
- Display name, number, subject or title according to what is available [issue 37](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/37)
- Handle address field properly [issue 108](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/108)

## Version 1.26

> [!IMPORTANT]
> A new editor (query and script) is available in apex runner and data export with new features:
> - Inplace suggestions (can be disable in option)
> - Modular syntax highlighting for APEX, SOQL, and SOSL
> - Automatic indent on new lines
> - Indent selected text or lines with tab key
> - Parentheses, curly brace, brackets, or quotes
>   - Wrap selected text
>   - Automatic close completion


### Editor

- Migrate apex runner to new editor [issue 85](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/85)
- Add option to show/hide proposal with ctrl+space shortcut [issue 89](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/89)
- Highlight keywords [issue 62](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/62)
- Move suggestion over text area with list as regular IDE do [issue 41](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/41)
- Improve quote in editor [issue 73](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/73)
- Missing close/open char (parenthesis, bracket, curly brace), corresponding open/close char must be in red. [issue 90](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/90)

### Popup

- Escape to close popup [issue 71](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/71)
- Resize popup window [issue 77](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/77)


### Option

- Manage custom links in option [issue 91](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/91)
- Enhance option component (template, history, ...) [issue 80](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/80)

### Table

- Migrate data-loader to new table react component [issue 75](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/75)

### Flow

- Access flow version details from flow builder [issue 86](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/86)
- Clear old flow versions inside FlowBuilder [issue 50](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/50)

### Log and Profile

- Upload a previous log file [issue 103](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/103)

### Other

- Navigation bugs: custom settings and knowledge link [issue 91](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/91)

## Version 1.25

- Metadata: download data model by @dufoli in [issue 11](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/11)
- Apex fields and methods suggestion by @dufoli in [issue 45](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/45)
- Log: improove ux and performance by @dufoli in [issue 43](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/43)
- data export: Inline edit by @dufoli in [issue 47](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/47)
- Metadata: UX multi column and search  by @dufoli in [issue 55](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/55)
- Close popup on inspect and data export by @dufoli in [issue 42](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/42)
- save query history with comments, fix horizontal scroll, make apex log more readable, fix stop polling and restart, typo by @dufoli in [issue 63](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/63)
- auto indent on new line by @dufoli in [issue 58](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/58)
- indent/unindent selection with tab/shift tab by @dufoli in [issue 59](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/59)
- Wrap selected text with paretheses, brackets or quotes by @dufoli in [issue 60](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/60)
- make popup button movable by @Dufgui in [issue 24](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/24)
- support new domain : salesforce-setup.com

## Version 1.24

- Export: Support comments in SOQL / SOSL [issue 22](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/12)
- Export: format query SOQL/ SOSL [issue 22](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/12)
- Export: keep header on top of result on scrolling [issue 20](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/20)
- Export: Add download CSV [issue 26](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/26)
- Inspect: suggest value for picklist [issue 28](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/28)
- Import: assignment rule for Lead, Case and Account [issue 23](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/23)
- Popup: increase height of pannel and move it heigher
- Fix misc bugs (conecteed app,...)
- Log: Fix encoding for log dowload [issue 33](https://github.com/dufoli/Salesforce-Inspector-Advanced/issues/33)

## Version 1.23

- Export SOQL: suggest field and related object link in subquery: SELECT Id, (SELECT Id from Contacts) FROM Account
- Export SOQL: suggest field value with IN, LIKE, excludes(), includes()
- Export SOQL: respect order of column
- Export SOQL: Remove total, done, index column for subquery result 
- Export SOSL : execution
- Export SOSL : suggest keywords, field and object
- Apex Runner: execute batch, enqueue job or just anonymous code
- Apex Runner: poll log
- Apex Runner: auto suggest className
- Log: profiler
- Log: search with autoscroll
- Log: download

