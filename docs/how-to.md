# How to

## Org launcher (toolbar button)

Click the extension button in the browser toolbar to open the list of your saved orgs:

![Org launcher](screenshots/org-launcher.png)

- Type in the search box to filter by name, URL or username, use the arrow keys to select an org and Enter to open it.
- Click an org to open its login page in a new tab. If a username is saved, it is prefilled on the login page.
- Click `+` to add an org: a name, the org URL (e.g. `https://mydomain.my.salesforce.com`, `https://login.salesforce.com` or `https://test.salesforce.com`) and an optional username. When the current tab is a Salesforce org, its URL is prefilled, otherwise use "Use current tab". Lightning, Visualforce and Setup URLs are converted to the My Domain URL.
- `Shift`+click (or `Shift`+`Enter`) opens the org in a new window, `Alt`+click (or `Alt`+`Enter`) in a private window. A private window needs the extension to be allowed in private browsing ("Allow in Incognito" in Chrome, "Run in Private Windows" in Firefox).
- Each org has a landing page opened once logged in: Home, Setup, or a custom path (e.g. `/lightning/o/Account/list`; a pasted full URL is reduced to its path).
- Drag and drop an org to reorder the list. The order is saved.
- The org of the current tab is shown first, with a "current tab" badge.
- Click the username of an org to copy it to the clipboard.
- Hover an org to open it in a new window (⧉) or a private window (🕶), open its options page (⚙), edit it or delete it.
- When adding or editing an org, you can also set its favicon color (color picker, `#rrggbb` or an image URL; empty = automatic color) and the consumer key of the External Client App used for OAuth (empty = default). These are the same settings as in the options page. They are hidden for `login.salesforce.com` / `test.salesforce.com`, which are not an org.
- At the first opening, the list is filled with the orgs already used with the extension (having settings saved by it: session, OAuth consumer key, favicon, debug log level...), with their My Domain URL and name.
- The password is never stored. Saved orgs are kept in the extension local storage of the browser.
- The extension options page is opened from the "Options" link at the bottom.

## Apex Runner

In order to run anonymous apex code, you can use apex runner.
It is usefull to launched a batchable or a queuable. The log result will be poll during 15 min and can be resumed if needed.

![image](screenshots/apexRunner.png)

Then you can check result on log and go to log analyzer to analyze it.

![image](screenshots/viewLog.png)

The results area has 4 tabs: **Logs** (executed scripts and their logs), **Jobs** (batch/queueable jobs), **Tests** and **Coverage**.

- Use **Delete all logs** to clear old ApexLogs from the org, and **Open empty logs** to open the log viewer without running anything.
- Click **Run All Unit Tests** to run all tests in the org (confirmation required); results appear in the Tests tab and code coverage per class in the Coverage tab, with lines highlighted in red where coverage is below 75%.
- To view the code and the line coverage of a class or trigger, open **Apex Code** from the popup, see below.

## Apex code and code coverage

The Apex Code page shows the code of an Apex class or trigger, with each line colored by its code coverage: green when tests executed it, red when no test did. Open it with:

- the **Apex Code & Coverage** button of the popup (shortcut `c`), then pick a class or trigger,
- **View Code & Coverage** in the menu of an Apex class or trigger Id in a results table (e.g. the Id column of the Coverage and Tests tabs of Apex Runner, or a Data Export query on `ApexClass`),
- **View Code & Coverage** in the popup, on the Setup page of an Apex class or trigger.

To run tests, add test classes in the right panel: the test classes which already cover the code are suggested. The list contains the test classes of the org, as in the Developer Console; check **Include managed packages** to list the test classes of installed packages too. If this list cannot be loaded, all the Apex classes are listed.

To run the tests of a module again, type a name and click **Save set**: the tests to run are saved as a test set, then **Load a test set...** replaces the tests to run by the classes of the test set. Test sets are saved in the browser by class name, so a test set created in a sandbox also works in production and in the other sandboxes; the classes which do not exist in the current org are listed. Click **Run Tests**: when the run is complete, the results are listed (check **Failed tests only** to hide the passed ones, click **Rerun Failed Tests** to run again only the failed test methods) and the coverage switches to **Last run**, the lines executed by these tests only. **Org coverage** shows the coverage of all the tests of the org. Click a line of a failed test's stack trace to go to that line.

Check **Debug logs** to log the test runs: before running tests, the page sets a trace flag on the current user, with the debug level and the duration (minutes) of the options (`SFDC_DevConsole` and 15 minutes by default), or extends the existing one. A **Log** link next to each test result opens the debug log of its test class in the log viewer.

Click **Edit** to edit the code, with the same autocomplete as Apex Runner (variables visible at the caret, classes, objects, and after a dot the fields, properties and methods of a variable, a class or an object, inline SOQL; Ctrl+Space shows or picks a suggestion, Esc hides them), then **Save** (or Ctrl+S) to compile and save it, as the Developer Console does: compile errors are listed above the code, click one to go to its line. If someone else saved the class or trigger since you opened it, you are asked before overwriting their changes. After saving, the org coverage is loaded again and the tests to run are kept. Salesforce does not allow saving Apex this way in production orgs: deploy it instead. The code of installed managed packages cannot be edited.

The **Last run** coverage needs the coverage per test, so it is empty when the org stores only aggregated code coverage (Apex Test Execution options in Setup).

## Clone a User

From the extension's Users tab, select an active user and click **Clone**. Enter a unique username, then enter the user's email address. The email prompt defaults to the username but can be changed independently. Complete the first-name and last-name prompts to create the user with the source user's writable fields and assignments.

## Popup search filter checkboxes

The Objects, Users and Shortcuts quick-search tabs in the popup each have filter checkboxes (all enabled by default) to narrow results:

- Users: "Include inactive users" and "Include portal users".
- Objects: "Object schema" and "Records" (recently viewed records for that object).
- Shortcuts: "Flows", "Profiles", "Permission Sets", "Communities" and "Apex classes".

## User tab actions

Selecting a user in the popup's Users tab shows, in addition to Enable Log:

- **Clone**: clone the current user with all permission set, permission set group, profile and role, a popup will ask you username.
- **Login as Incognito**: opens a "Login As" session for that user in a new incognito/private window instead of the current one.
- **Reset Password**: prompts for confirmation, then resets the user's password (shown only for active users).
- **Enable/Disable LC debug mode**: toggles Lightning (Aura/LWC) component debug mode for that user.

## Export a List View

While viewing a list view in Salesforce, the popup shows an **Export List View** button (shortcut `L`) that downloads the list view's rows as CSV.

## Convert a Salesforce Report to a SOQL query (Beta)

While viewing a Report record in Salesforce, the popup's **Export** button opens Data Export pre-filled with an equivalent SOQL query built from the report's columns, filters and groupings, so you can tweak and re-run it directly.

## log analyzer

The analyzer has 5 tabs:

- **Raw log**: displays the raw log and lets you search keywords in it.

  ![image](screenshots/logViewer.png)

- **Profiler**: a treeview to analyze the log in detail, useful to troubleshoot any issue when you reach an org limit such as DML, SOQL, callout or CPU time.

  ![image](screenshots/logProfiler.png)

- **Flame graph**: for CPU limit exceptions (duration over 10 seconds), visualize where time is spent.

  ![image](screenshots/flame_chart.png)

- **Apex**: pick an Apex class from the dropdown to view its source with line numbers; lines that produced log output are highlighted, click one to see the matching log lines on the right (and click a log line to jump back to it in the Raw log tab). The log of an anonymous Apex run (Apex Runner, Execute Anonymous) also lists its code as "Anonymous Apex", selected by default.
- **Ressource**: lists every distinct SOQL, SOSL, DML and callout found in the log with an occurrence count; click one to jump to it in the Raw log tab. Use the filter dropdown to narrow it to one kind (CALLOUT/SOQL/SOSL/DML).
- **Limits**: governor limits consumed by the transaction (SOQL queries, query rows, DML, CPU time, heap size...), one table per namespace, with used/max values, percent and a progress bar (orange from 50%, red from 80%). The highest value seen in the log's `CUMULATIVE_LIMIT_USAGE` blocks is kept; limits measured between `Test.startTest()` and `Test.stopTest()` are shown separately as "Test limits". Requires the Apex Profiling debug level at INFO or higher.

## Org Analyzer

Open it from the popup and go to the "Org Analyzer" button. It scans your org for security, code-quality, unused-resource, migration and maintainability issues (e.g. too many validation rules/triggers per object, SOQL/DML in loops, hardcoded IDs, SOQL injection risks, Apex classes without an explicit sharing model, unreferenced Apex classes, Process Builder/Workflow candidates for Flow migration, active Flows on an old API version, Visualforce/Aura candidates for LWC migration, too many system admins, deep role hierarchies, inactive users, over-permissioned Connected Apps, Security Health Check risks, elevated permissions granted by permission sets, logins with outdated TLS, org limits and licenses close to their maximum, failing async and scheduled jobs, and more).

1. Check/uncheck the rules you want to run, then click **Analyze org**. Rules are grouped by category (Objects & Fields, Security, Apex, Users, Automation & UI, Limits & Operations), each with its own checkbox to select the whole category. Hover a rule to see what it checks and its threshold. Your selection is remembered for the next time. Click the "Rules" title to fold or unfold the list of rules (it is folded automatically when the analysis starts, to give the room to the results); when it is unfolded, scroll the page down to the results.
2. Rules that need many API calls (field analysis, Apex source scanning) are marked with a warning icon: uncheck them on orgs close to their API limit. A warning banner is shown while such a rule is selected.
3. Results stream in as each rule completes, colored by priority (1 - Critical to 5 - Info). Click a priority in the summary bar above the results (or use the priority and rule dropdowns) to filter them.
4. Each result has a `setupLink` column: click the ↗ icon to open the Setup page where the issue is fixed (the object's validation rules, the Apex class, the connected app, the Migrate to Flow tool, ...).
5. If a rule can't be evaluated (e.g. a query not supported by the org), a **Rule failed** result with the error is shown instead of silently returning nothing.
6. Once the analysis is over, the number of API requests it used (org-wide daily counter, approximate) and the remaining ones are shown next to the status.
7. Click the download icon to save the results as a CSV (including the Setup links).

  ![image](screenshots/org_analyser.png)

> **Warning**
> The Org Analyzer makes extensive API calls. Monitor your org's API limits and save results via the CSV download for later reference.

Any results table (Data Export, Inspect, ...) shows a ↗ icon next to cells containing an `http(s)://` URL to open it in a new tab; clicking the text still copies it and double-clicking still edits it.

## Flow Analyzer

While viewing a Flow in Flow Builder, open the extension popup and click **Analyze Flow** to open a report of potential issues found in the flow's metadata: performance (DML/action calls in loops, Get Record fetching all fields), best practices (missing description, unused variables, unconnected elements, not using Auto Layout), security & reliability (hardcoded IDs/URLs, missing fault paths or null handlers), maintainability (high cyclomatic complexity, naming convention violations, old API version, too many versions) and logic issues (recursive triggers, same-record field updates). Each finding shows a severity (error/warning/info), a message and, where relevant, the list of affected elements.

**Describe Flow with AI** (next to Analyze Flow in the popup) is a separate feature: it sends the flow's metadata to your configured AI provider to get a plain-language description — see [AI Assistant](#ai-assistant) below for setup.

## Dependency Viewer

Open it from the popup. Pick a metadata **Type**, then start typing in **Component Name** for autocomplete suggestions, then click **Get Parent Dependencies** (what uses this component) or **Get Child Dependencies** (what this component uses) to build a hierarchical dependency tree (flows are scanned for subflow references too, shown as a progress indicator while running). Once you have results, click **Export package.xml** to download a `package.xml` covering the whole dependency tree, ready for the sf CLI.

## Platform Event Manager (Streaming)

Open it from the popup ("Streaming" button). It has 5 tabs:

- **Monitor**: shows every event received since the page opened. Filter results with the search box, narrow to one event type with the dropdown, restrict to a date/time range with the start/end date pickers (based on the event's `CreatedDate`), and use the download icon to export captured events as CSV.
- **Subscribe**: pick an event type (Platform Event, Generic Event, Change Data Capture, PushTopic, Real-Time event, ...) and a topic/channel, then click **Subscribe**. Active subscriptions are listed below with a delete icon to unsubscribe. Real-Time event topics are fetched from the org's `RealTimeEvent` object, listing only entities with monitoring currently enabled.
- **Publish**: pick a Platform Event or Generic Event channel, type a JSON payload and click **Publish**; the raw API response is shown below.
- **Create**: register a new PlatformEventChannel, PlatformEventChannelMember or PushTopic (with its SOQL query and Create/Update/Undelete/Delete notification flags) without leaving the page.
- **Graphic**: shows the same events as Monitor rendered as a flame-graph timeline (one bar per event, positioned by `CreatedDate`), updating live as new events arrive.

## SOSL

In data Export, you run an SOSL query in order to retreive some data across multiple objects:
![SOSL](screenshots/sosl.png)

## Assignment rules

In data import, you can choose to use assigment rules or not for lead, case and even Account (territory management).

## Data import: Bulk API, hard delete and retrying failures

- The **API Type** dropdown includes **Bulk**, for large import/update/delete jobs, in addition to the standard REST/Tooling APIs.
  Records are sent in Bulk API 2.0 jobs, one job at a time; with Update and Upsert an empty cell sets the field to null, like with the other APIs. **Cancel Queued** aborts the running job: records not processed yet go back to Queued and **Resume Queued** sends them in a new job.
- The **Action** dropdown includes **Hard Delete** (permanently deletes records, bypassing the recycle bin), available with the Bulk API.
- After running an import, failed rows are marked in the results (with a status/error column); fix the data directly in the input and click **Retry Failed** to resubmit only the rows that failed.

## Copy records to a sandbox (Data Transfer)

Copy production records, with their related records, to a sandbox to reproduce an issue, without writing SOQL.

- On a record page, open the Inspector popup and click **Copy to Sandbox** to start from this record.
- Open **Data Transfer** from Data Export with **Send to Sandbox**: the object and the `WHERE` of the query are reused, and the relationships of its subqueries are checked, e.g. `SELECT Id, (SELECT Id FROM Contacts), (SELECT Id FROM Opportunities) FROM Account WHERE Id = '001...'`.
- **Start from**: the object of the records to copy. **WHERE**: a SOQL condition without the `WHERE` keyword, e.g. `Id = '001...'`; press Enter to count the matching records.
- **Target**: pick a sandbox among the orgs you are logged in to with this browser. The copy is blocked when the target org is not a sandbox or is the current org.
- **Objects**: check the related objects to copy, e.g. the Contacts and Opportunities of an Account; expand a checked object (▸) to check its own relationships, e.g. the Opportunity Products and Contact Roles of the Opportunities. The number of records is shown for each relationship. A record reached by several relationships (e.g. a Contact Role under an Opportunity and under a Contact) is copied once. History, share and feed objects are only listed with **Show all relationships**. Objects missing or not createable in the sandbox cannot be checked. At most 20,000 records can be copied at once.
- **Fields**: every field which exists and is createable in both orgs is copied. Click **Fields** on an object to uncheck some, e.g. a field missing a picklist value in the sandbox or triggering an automation. The field linking a record to its parent is always copied.
- **Match by**: for an object with an external ID field in the sandbox, pick it to upsert the records on it instead of inserting them: records whose value already exists in the sandbox are updated, the others are inserted. The field is then always copied.
- **Each run**: **Creates new copies** inserts the records each time; **Updates the previous copies** updates the records copied to the same sandbox by a previous run (their Ids are remembered in this browser, per sandbox) and inserts the others, e.g. those deleted from the sandbox since.
- Click **Load records**, then review **Links to records not copied**. Copies get new Ids, but a lookup can point to a production record which is not part of the copy (e.g. `Opportunity.CampaignId`): choose **Leave empty** (default), **Keep production Id** (works in a full or partial sandbox, which holds that record with the same Id as production; fails otherwise), **Copy them** to copy these records too, then click **Load records** again; their own links are then listed, or **Match by external ID** to point the lookup to the sandbox record with the same value of an external ID field (picked among the external ID fields of the linked object in both orgs; click **Load records** again to see how many are found). A lookup whose record is not found, or found more than once, is left empty. Lookups to users, queues, record types and other setup records keep their Id, since a sandbox created from production keeps them.
- Click **Copy**: records are inserted in an order computed from their lookups (e.g. Accounts, then Contracts, then Opportunities, then Opportunity Products), and lookups between copied records point to the new records. Lookups which cannot be set at insert, like `Account.ParentId` between two copied accounts or a cycle between objects, are set by an update once all the records are inserted.
- Records which failed (or were skipped because their parent failed) are listed with their error; fix the cause in the sandbox (validation rule, duplicate rule, missing record type...) or uncheck the field, and click **Retry Failed**, which also copies the records left by **Stop**. **Copy Results** copies the source Id, new Id, status and error of every record.
- Type a **Transfer Label** and click **Save Transfer** to keep the start object, filter, target sandbox, checked relationships, unchecked fields, Match by fields, link choices and run mode; pick it in **Saved Transfers** to run the same transfer again. As for saved queries in Data Export, the list can be searched, and each saved transfer can be renamed, tagged or deleted.
- The copy contains production data: mind personal data.

## Inspect: Field Usage Analysis and search keywords

On the Inspect page, open an object then click the actions menu (the down-arrow button next to New/Export/More) and select **Show field usage** to see, for every field on the object, the percentage of records that have a value populated — useful for finding unused or underutilized fields.

The field/object search box also matches against a field's formula or roll-up summary definition (so searching part of a formula finds the field that uses it), and supports the special keyword **Stored field** to list only plain fields (not formulas, not roll-up summaries).

## SOQL editor and data export

The SOQL editor support color, suggestion over text, and we have fixed a lot of issue in suggestion of original Salesforce inspector (subquery object name, subquery field suggestion, in list suggestion, __r suggest all custom relation, ...)

GraphQL queries (e.g. `{ uiapi { query { Account { edges { node { Name { value } } } } } } }`) also get keyword, object and field suggestions and syntax highlighting, including:

- relationship fields (e.g. `Account { Name { value } }`) and child-relationship sub-queries (e.g. `Contacts { edges { node { ... } } }`)
- `where`, `orderBy`, `first` and `after` arguments on an object, e.g. `Account(where: { Industry: { eq: "Energie" } }, orderBy: { Name: { order: ASC } }, first: 10)`
- `aggregate` queries (e.g. `{ uiapi { aggregate { Opportunity { edges { node { aggregate { Amount { avg { displayValue } } } } } } } } }`)

Suggestion clicks insert already-balanced braces so you don't have to close them by hand. `and`/`or` combinator arrays in `where`, grouping fields alongside an `aggregate` selection, and "Format Query" are not supported for GraphQL yet.

Technical column (done, count, object type) can be skipped with an option.

Date format and date time format is now customizable in option. So data can fit directly to your need.
By the way, Data import date format can be customized too.

## AI Assistant

Configure an AI provider from Options > API tab, "Integration with AI (SOQL & Apex Generation)": pick a **Default AI Provider** (OpenAI/ChatGPT, Mistral AI, Anthropic/Claude, or AgentForce/Salesforce Einstein) and enter that provider's API key (get one from the linked OpenAI/Mistral/Claude console pages). For AgentForce, Prompt Builder must be enabled in Setup; the option panel can auto-import and configure the three required prompt templates ("GenerateSOQL", "AnalyzeFlow" and "GenerateApex") for you, or you can point it at your own template names.

Once configured, AI is available from:

- Data Export: click **🤖 Generate with AI** next to the query editor to generate a SOQL query from a natural-language description.
- Apex Runner: click **🤖 Generate with AI** next to the script editor to generate an anonymous Apex script from a natural-language description. Type `@` in the prompt to search and insert an Apex class or a Salesforce object by name; the AI is given that class's source (or that object's fields) as context so the generated script references it correctly.
- Flow Builder (via the popup, on a flow page): click **Describe Flow with AI** to get a plain-language description of the open flow.

## Batch/list query parameters, Bulk API and query tools

In Data Export, next to the query editor:

- **Format Query**, **Export Query** (copies a shareable query URL) and **Query Plan** (runs Salesforce's Query Plan API on the query) are available as buttons above the editor.
- Click the toggle icon (title "Use list parameter in query") to open **Batch Parameters**: paste one value per line (quote text values), set a **Batch size**, then reference the pasted list as `$1` in the query, e.g. `...WHERE Id IN ($1)` — the query re-runs once per batch of pasted values.
- The **API Type** dropdown next to the query lets you run the query via **Query** (standard REST), **Tooling** (metadata) or **Bulk** (for large datasets; download only, no inline result grid).

## Query history and saved queries

The **History** and **Favorite** dropdowns above the query editor (also available in Apex Runner) let you manage past and saved queries:

- Click the pencil icon to **rename** an entry, the chevron to expand/collapse and preview its full query text, and the trash icon to delete it.
- Add or remove **tags** on a saved query directly from the list (type a tag and press enter; click the "x" on a tag to remove it).
- Type a **Query Label** and click **Save Query** to add the current query to Favorites.

## Sort, filter and copy data export results

- Click the sort icon (▼▲) in a column header to sort by that column; click again to reverse the order.
- Click into the "Filter Results" box to reveal a field dropdown and an operator dropdown (Contains, Equal, Not equal, Starts With, Ends With) to filter the result grid on a specific column, including computed/non-queryable columns.
- Selecting and copying result cells also copies an HTML representation, so pasting into Excel, Word, Jira and similar tools preserves the table structure (not just plain text).

## Data export inline edit and picklist

On Data export, you can dit directly a field by double clicking on cell. Id must be present on SOQL and only field of main object is editable.
For picklist, a list of picklist value is displayed with auto suggestion.
A single click on a cell copies its value to the clipboard (the cell briefly flashes green to confirm).


## Use Sf Inspector with an External Client App

---

If you enabled "API client whitelisting" (a.k.a "API Access Control") in your org, SF Inspector may not work anymore.

To secure the extension usage, you can use a OAuth 2.0 web server flow to get an access token, linked to a external client app installed in your org. (it replace the Connected App obsolete in spring 2026)

To create the "SF Inspector Advanced" external client app:

1. Navigate to Setup `External Client App Manager` , and click `New External Client App`
2. Fill `External Client App Name`, `Contact Email`, set `Distribution State` to local
3. Expand `API (Enable OAuth Settings)` section then check `Enable OAuth`
4. Set callback url to `{browser}-extension://{chromeExtensionId}/data-export.html` (replace `{chromeExtensionId}` by the actual ID of the extension in your web browser you can check with url of data export (example: chrome: `dbfimaflmomgldabcphgolbeoamjogji`, firefox: `6b1e983e-4f0f-4519-afb2-81d0213341d7`) and browser with `moz` for firefox and `chrome` for chrome).
5. Select oauth scopes : `Manage user data via APIs (api)` and `Manage user data via web browsers (web)`

   > **Warning**
   > Don't forget to replace "chromeExtensionId" with your current extension Id
   > ![External client App](screenshots/connectedApp.png)
6. Deselect `Require secret for Web Server Flow` and `Require secret for Refresh Token Flow`
7. Select `Require Proof Key for Code Exchange (PKCE) extension for Supported Authorization Flows` and leave other checkbox to default
8. Save
9. Go to `Settings` tab then open OAuth Settings section then Click `Consumer Key and Secret` button
10. enter verification code
11. copy the Consumer Key then open the option page

   ![Option button](screenshots/options_button.png)

12. Go to `API` tab and paste the consumer key in field `consumer key`

   ![Client Id](screenshots/options_api_tab.png)

13. Refresh page and generate new token

   ![Generate Token](screenshots/generateAccessToken.png)

## Migrate saved queries from legacy extension to Salesforce Inspector Advanced

1. Open data export page on legacy extension
   ![Right click on data export and Inspect](assets/images/how-to/inspect-legacy.png)
2. Get saved queries from `insextSavedQueryHistory` property
   ![Edit value on local storage from browser dev tool](assets/images/how-to/query-history.png)
3. Open it in VS Code, you should have a JSON like this one:

   ```json
   [
     { "query": "select Id from Contact limit 10", "useToolingApi": false },
     { "query": "select Id from Account limit 10", "useToolingApi": false }
   ]
   ```

   From there you have two options

   Import the queries by adding a label for each one with the label in query property suffixed by ":"
   ie.

   ```json
   [
     {
       "query": "Contacts:select Id from Contact limit 10",
       "useToolingApi": false
     },
     {
       "query": "Accounts:select Id from Account limit 10",
       "useToolingApi": false
     }
   ]
   ```

Re-import this json in the new extension (with the same key `insextSavedQueryHistory`)

## Define a CSV separator

Add a new property `csvSeparator` containing the needed separator for CSV files

   ![set csvSeparator on local storage from browser dev tool](assets/images/how-to/csv-separator.png)

## Disable query input autofocus

From popup button, go to option menu, and slect user experience tab to switch off option `disable query input autoFocus`

![Option User Experience tab](screenshots/options_ux_tab.png)

## Add custom query templates

Enter value in "Query Templates" option with your custom queries separated by "//" character.
Example:

`SELECT Id FROM// SELECT Id FROM WHERE//SELECT Id FROM WHERE IN//SELECT Id FROM WHERE LIKE//SELECT Id FROM ORDER BY//SELECT ID FROM MYTEST__c//SELECT ID WHERE`

![Option Data export tab](screenshots/options_data_export_tab.png)

## Open links in a new tab

If you want to _always_ open extension's links in a new tab, open option from popup menu then in user experience tab, you can switch on the `Always open links in a new tab"`

![Option User Experience tab](screenshots/options_ux_tab.png)

If you want to open popup keyboard shortcuts, you can use the 'ctrl' (windows) or 'command' (mac) key with the corresponding key.
Example:

- Data <ins>E</ins>xport : e
- Data <ins>I</ins>mport : i
- Org <ins>L</ins>imits : l
- <ins>D</ins>ownload Metadata : d
- E<ins>x</ins>plore API : x

## Disable metadata search from Shortcut tab

By default when you enter keyword in the Shortcut tab, the search is performed on the Setup link shortcuts _AND_ metadata (Flows, PermissionSets and Profiles).
If you want to disable the search on the metadata, you can go to options then on user experience tab, switch off `Search metadata from Shortcut tab` 

![Option User Experience tab](screenshots/options_ux_tab.png)

## Enable / Disable Flow scrollability

Go on a Salesforce flow and check / uncheck the checbox to update navigation scrollability on the Flow Builder on the header bar. You can modify it too inside option on user experience tab by switching `Flow Scrollability`.

![Checkbox is on header of each flow](screenshots/flow_scroll.gif)

## Clear old Flow versions

Go on a Salesforce flow, open the extension popup and click the `Clear old flow versions` button (next to `Analyze Flow`, `Where it is used` and `Version Details`) to delete flow versions older than the `Number of flow version to keep` option. You can modify `Number of flow version to keep` option on user experience tab.

![Checkbox is on header of each flow](screenshots/clearOldFlowVersions.png)


## Add custom links to "Shortcut" tab

Because one of the main use case for custom links is to refer to a record in your org, those links are stored under a property prefixed by the org host url.
You can add or remove custom link under option Menu then User experience tab:
![Option User experience tab then add custom link](screenshots/option_custom_links.png)

Then copy the url and add `_orgLinks` for the property name.
Now you can enter the custom links following this convention:


ET VOILA !

![Shortcut tab search](screenshots/shortcut_search.png)

## Enable summary view of PermissionSet / PermissionSetGroups from shortcut tab

Since Winter 24, there is a beta functionality to <a href="https://help.salesforce.com/s/articleView?id=sf.perm_sets_summary_page.htm" title="view Pset summary">view a summary of the PermissionSet / PermissionSetGroups</a>


You can enable this view for the Shortcut search by going to options, on user experience tab then switching on the option `Open Permission Set / Permission Set Group summary from shortcuts` 
![image](screenshots/options_ux_tab.png)

Then when you click on a PermissionSet / PermissionSetGroups search result, you'll be redirected to the summary.

## Customize Create / Update rest callout headers (to prevent execution of auto assignment rules for Accounts, Cases, or Leads)

[Assignment Rule Header](https://developer.salesforce.com/docs/atlas.en-us.api_rest.meta/api_rest/headers_autoassign.htm)

From the popup, click on "Options" button and select the API tab.

![Option API tab](screenshots/options_api_tab.png)

If you want to prevent auto assignment rules, set the `createUpdateRestCalloutHeaders` property to `{"Sforce-Auto-Assign" : false}`

## Update API Version

Since the plugin's api version is only updated when all productions have been updated to the new release, you may want to use the latest version during preview windows.

> [!IMPORTANT]
> When you manually update the API version, it won't be overriden by extension future updates.

![Change API from footer of popup](screenshots/change_api_version.gif)

## Download Event Log Files

To make your life easier and avoid third party tools or login to ELF website, we implemented the download option from the data export page.
When quering EventLogFile, add the "LogFile" field in the query and click on the value to download corresponding log.

![Download Log](screenshots/download_log.png)

## Enable debug logs

Sometimes you may want to enable logs for a particular user.
From User tab, click the "Enable Log" button.

By default, this will enable logs with level "SFDC_DevConsole" for 15 minutes.

If the user already has an active trace flag (set from the popup, the Developer Console or Setup), the button shows "Disable Logs" instead: hover it to see the log type, debug level and expiration, click it to delete the active trace flags of the user.

![Enable debug log for a user](screenshots/enable_log.png)

You can update the debug level (configuration is per organization) and duration (for all organizations) on the Options page.

![Option Enable Log tab](screenshots/options_log_tab.png)

> **Warning**
> Increasing the default duration may lead to a high volume of logs generated.

## Display query performance in Data Export

To enable performance metrics for queries on the data export page, open the Options screen and select the Data Export tab,
then set "Display Query Execution Time" to enabled. Total time for the query to process and, when applicable, batch stats (Total Number of Batches, Min/Max/Avg Batch Time)
are displayed.

## Editor suggestions on Ctrl+Space only

By default, the autocomplete list of the editors (Data Export, Apex Runner, Formula Helper) is displayed while you type, and no suggestion is highlighted until you press an arrow key.
To show suggestions only on demand, open the Options screen, select the User Experience tab, and enable "Editor suggestions on Ctrl+Space only, first one pre-selected" (disabled by default). With this option:

- typing never opens the list: press Ctrl+Space to display it
- the first suggestion is highlighted, so it can be picked directly with Enter, Tab or Ctrl+Space
- the list closes once a suggestion is picked (or with Esc)

## Explore API

Open it from the popup ("Explore API" button). Pick an HTTP method and enter the API URL (e.g. `/services/data/v59.0/graphql`), set headers and a request body (JSON, raw or CSV depending on the call), then run the request — response time is measured and shown with the result.

- The **Templates** dropdown has ready-made requests to start from: Services list, Update account (REST), a SOQL query, a GraphQL query, deploy status, Bulk API create/insert/finish job, Chatter news feed, Report data, and Platform Event Channel / Channel Member creation.
- Past calls are kept in a **History**, and you can **save** a request for reuse later; small responses are stored with the history entry.

Example GraphQL query to try (via the "GraphQL" template or pasted directly as the body with method POST):

`{ "query": "query accounts { uiapi { query { Account { edges { node { Id  Name { value } } } } } } }" }`

![Explore API then run code in dev console and select raw json](screenshots/explore_api.gif)

## Customize extension's favicon

From the option page, you can customize the default favicon by:

- a predefined color among those values (green, orange, pink, purple, red, yellow)
- a custom favicon url (ie "https://stackoverflow.com/favicon.ico")

The customization is linked to the org, it means you can have different colors for DEV and UAT env for example.

You can choose to autogenerate color by environment. The same color will be used for Salesforce extension and Salesforce environment but salesforce inspector extension have a different icon. So you can find quickly the right envionment from tab.

![Option User experince tab](screenshots/options_ux_tab.png)

## Metadata Retrieve

Open it from the popup ("Download Metadata" button, shortcut `d`). The page is now split into four tabs:

- **Download Metadata**: search & filter metadata to build a selection, then download it as a zip or as a `package.xml` for the sf CLI. Two search sources are available: **Recent changes** (default) lists source-tracked changes from `SourceMember` with a created/modified/deleted operation, and the metadata type defaults to **All** (pick "All" in the type suggestions to reset a selection); it is only shown on scratch orgs and sandboxes with source tracking enabled, other orgs only get **All metadata**, which lists every component of the selected types via `listMetadata`. Pick one or more metadata types (autosuggest), and optionally narrow the results by metadata name (contains), folder (contains, autosuggest of the folders of the selected types, shown in **All metadata** only when a foldered type such as Report, Dashboard, Document or EmailTemplate is selected), modified date range (from/to) and who last modified it (autosuggest on user name). Click **Search** to list the matching components, select the ones you want, then download the metadata zip or generate the `package.xml`. You can instead switch to "Upload a package.xml" to drop an existing `package.xml` and download that selection directly, without going through Search.
- **Download Translation**: pick a language and one or more objects (search/select all supported) to download a `CustomObjectTranslation` + global Translations (custom labels, tabs, etc.) zip for that language, similar to Workbench's translation download. If Translations aren't enabled on the org, a warning is shown instead of failing the whole load.
- **Upload Metadata**: drag & drop (or browse to) a metadata zip to deploy it to the org. Deploy Options let you check-only (validate without deploying), allow missing files, ignore warnings, perform a retrieve, and purge on delete.
- **Data Model**: download a CSV export of all objects and fields in the org.

!!! tip "Metadata API format vs source format"
    The downloaded zip uses the Metadata API format (e.g. `flows/MyFlow.flow`, `objects/Account.object`), not the source format used by VS Code / the sf CLI (e.g. `flows/MyFlow.flow-meta.xml`, decomposed `objects/Account/fields/...`). To get source format files in your SFDX project, download the `package.xml` instead and retrieve it with the sf CLI from your project folder:

    ```
    sf project retrieve start --manifest package.xml --target-org <alias>
    ```

    Alternatively, an already downloaded zip can be converted with `sf project convert mdapi --root-dir <unzipped folder> --output-dir force-app`.

## Formula Helper

A standalone tool for writing and cleaning up Salesforce formulas: syntax highlighting, line numbers, autocompletion of field names, objects and formula functions, and real-time error checks.

- Open it from the **Salesforce Inspector Advanced Editor** toggle on the Setup page of a formula field or a validation rule (see below); it is no longer in the popup toolbar.
- Pick an object at the top of the page to get field autocompletion (including relationship fields, e.g. typing `Owner.` suggests `User` fields) in addition to function/operator suggestions. Press `Ctrl+Space` to bring up suggestions.
- The **Problems** panel below the editor lists client-side issues found as you type: unclosed/unmatched parentheses, unterminated strings, missing or misplaced commas, and function argument count mismatches. Click a problem to jump to its location in the editor. This is a local, best-effort check that complements — it does not call or replace — Salesforce's own "Check Syntax" button in Setup.
- Click **Format** to pretty-print a nested formula (line breaks and indentation for deeply nested function calls); `Ctrl+Z` undoes it like any other edit.
- Click **Copy result** to copy the current formula to the clipboard, ready to paste into the formula field/validation rule/flow you're editing in Salesforce Setup.

### Salesforce Inspector Advanced Editor directly in Setup

You can use the Formula Helper editor directly on the Setup page of a formula field or a validation rule, without copying and pasting.

![Formula editor in Setup](screenshots/formula_inplace_editor.png)

- A **Salesforce Inspector Advanced Editor** toggle is shown above the native formula textarea. Switch it on to replace the textarea with the Formula Helper editor; switch it off to go back to the native textarea. The toggle is off by default and its state is remembered for the next formula pages.
- **Object**: the object of the formula is detected from the page when possible (`Contact` in the screenshot); otherwise type it in this field. It drives the field autocompletion: fields, and lookup relationships (e.g. `Account` next to `AccountId`). Picking a relationship inserts `Account.` and lists the fields of the related object, to build `Account.Name`.
- **Autocompletion**: functions (marked with `Σ`), operators and fields are suggested as you type, or with `Ctrl+Space` depending on the editor suggestions option.
- **Problems** panel: errors are listed as you type, with their line and column, e.g. a missing argument before `)` or `IF() expects 3 argument(s), got 2` for an incomplete `IF(ISBLANK(Account.Name), )`. Click a problem to jump to it.
- **Format** pretty-prints a nested formula, and **Generate with AI** writes a formula from a description.
- Every change is written back to the native textarea, so Salesforce's **Check Syntax** and **Save** buttons work as usual, and the native **Insert Field** / **Insert Operator** buttons keep working too. Use **Check Syntax** for the final server-side check: the Problems panel is a local, best-effort check.
- If another formula editor was added to the page (e.g. by another extension), it is hidden when this editor is switched on, and the formula saved is always the one of the visible editor.
