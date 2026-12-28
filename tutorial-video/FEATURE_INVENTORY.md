# Feature inventory: Nirman Ledger

145 items. Checked in the running app, in Bangla, as each role. Labels are shown as they appear on screen, with the English version in brackets.

Roles: **A** Super Admin, **M** Project Manager, **C** Accountant, **S** Site Supervisor, **V** Viewer.

## Broken, unfinished or unclear

Seen in the running app on 28 December 2026. Nothing in the app was changed.

**Affects what the video must say**

1. There is no login. The app opens as the last chosen user, and anyone can switch to any active user, including Super Admin, without a password. Chapter 1 says there is no login, and chapter 7 says switching user is not real security.
2. All records stay in one browser on one device. Staff cannot share data, and clearing the browser's data deletes everything. There is no backup or import; CSV files cannot be loaded back.
3. **Restore sample data** wipes everything the client has entered. Chapter 20 warns about it.
4. A user who is created gets no email or password.
5. The app has no help page, so the "help" part of the video points to these chapters and the Super Admin.

**Problems to fix or accept**

6. Record wages fills in all days worked this month, without subtracting days already paid. A second wage entry in the same month pays the earlier days twice unless the number is corrected. Chapter 17 warns about it.
7. A PDF, or an image still over 350 KB after shrinking, is lost when the tab closes or the page is refreshed, although its name stays in the list. The form shows a small note only.
8. On phones, activity log descriptions stay in English in the Bangla version.
9. The message for using more stock than there is shows the unit in English ("২৪৪ bag").
10. The hints under latitude and longitude are in English ("e.g. 23.4607").
11. Cancel, Esc and changing the language discard a half-filled form without warning.
12. Deleting a progress update does not put the stage percent back.
13. A Project Manager or Site Supervisor cannot record payments, but can add a bill already marked as paid in full, which creates a payment. A Project Manager can likewise add an initial investment with a new project.
14. Payments cannot be edited, only deleted and recorded again.
15. When a role may not open the new or edit project form, the message says the form was not found, not that permission is missing.

**Not a fault, but worth knowing**

16. Sample records have no real files, so previews are drawn from the record.
17. Sample project, supplier and people names are in English.


## Getting around

| ID | Option | Where | What it does | How to use it | Who | What happens after |
| --- | --- | --- | --- | --- | --- | --- |
| N1 | Open the app | Any page | Shows the company's records | Open the address in a browser. There is no login screen | A M C S V | The dashboard opens as the last chosen user |
| N2 | Side menu | Left edge, computer | Opens each module; some have sub-pages | Click a name. **ছোট করুন** (Collapse) narrows the menu to icons | A M C S V (only allowed modules) | The page opens; the narrow menu is remembered |
| N3 | Path at the top | Top bar, left | Shows where you are | Click an earlier step to go back | A M C S V | That page opens |
| N4 | Search | Top bar, or Ctrl K | Finds projects, bills, suppliers, people and documents | Type two letters or more and click a result. Before typing it offers quick entries and pages | A M C S V (own modules and projects) | The record opens |
| N5 | **এন্ট্রি** (Record) button | Top bar; centre button on a phone | Starts a new record from any page | Click it and choose expense, payment, investment, material use, wages, document or project | A M C S, each with their allowed items. Hidden for V | The matching form opens |
| N6 | Language button | Top bar; account menu on a phone | Switches Bangla and English | Click it | A M C S V | The page reloads in the other language. Unsaved forms are lost. Typed names stay as typed |
| N7 | Theme button | Top bar; account menu on a phone | Light or dark screen | Click it; **ডিভাইসের মতো** (Same as device) is in the account menu | A M C S V | Changes at once and is remembered in this browser |
| N8 | Notification bell | Top bar | Newest alerts with an unread count | Click the bell, then an alert, or **সব পঠিত করুন** (Mark all read) | A M C S V | The related record opens; the count drops |
| N9 | Account menu | Initials, top right | Profile, activity log, settings, language, theme | Click your initials | A M C S V (**সেটিংস** (Settings) for A only) | The chosen page opens |
| N10 | **যাঁর হয়ে অ্যাপ দেখবেন** (View the app as) | Account menu | Switches to another active user, in place of a login | Choose a name | A M C S V | Menus, buttons and projects change to that user's. No password is asked |
| N11 | Phone layout | Screens under 1024 px (tables become cards under 768 px) | Bottom bar with the main pages, **এন্ট্রি** (Record) and **মেনু** (Menu) | Tap **মেনু** (Menu) for all modules; tap **ফিল্টার** (Filters) on a list to show its filters | A M C S V | Same records, laid out as cards |
| N12 | Blocked page message | Any module the role may not open | Says the role cannot open it | Use the button to go back to an allowed page | A M C S V | Nothing is changed |

## Lists and forms

| ID | Option | Where | What it does | How to use it | Who | What happens after |
| --- | --- | --- | --- | --- | --- | --- |
| T1 | Search a list | Above each list | Narrows the rows | Type part of a name; Bangla digits work too | A M C S V | The list narrows while you type |
| T2 | Filters | Above each list | Shows only matching rows | Choose a value; **ফিল্টার মুছুন** (Clear filters) removes them all | A M C S V | Rows, totals and the CSV follow the filter |
| T3 | **সময়কাল** (Period) filter | Dated lists and reports | Limits by date | Choose a period, or **নিজের মতো তারিখ** (Custom range) and two dates | A M C S V | Only records in that period show |
| T4 | Sort | Column headings | Orders the rows | Click a heading; click again to reverse | A M C S V | An arrow marks the sorted column |
| T5 | Pages and **সারি** (Rows) | Under long lists | Moves through the list | Use the arrows, or show 10 to 100 rows | A M C S V | The next rows show |
| T6 | **কলাম** (Columns) | Under projects, expenses and similar lists | Shows or hides columns | Tick a column | A M C S V | The column appears until you leave the page |
| T7 | **CSV এক্সপোর্ট** (Export CSV) | Above lists and reports | Saves the filtered list for Excel | Click it | Needs Export permission: A all; M all modules they see; C all except projects; S and V none. The activity log has it for everyone | A .csv file downloads |
| T8 | Three-dot menu | End of a row | Edit, delete and other actions for that row | Click the dots | Shows only allowed actions | The form or a confirmation opens |
| T9 | Open a record | List rows | Opens details | Click the name or the row | A M C S V | The detail page opens |
| F1 | Choose from a list | Forms | Picks a value | Click the box; type to search when the list is long | Anyone who can add | The value fills in |
| F2 | Required fields and errors | Forms | Stops incomplete records | Fields marked **(ঐচ্ছিক)** ((optional)) may stay empty; fix the red messages | Anyone who can add | Nothing is saved until the red messages are gone |
| F3 | Attach a file | Expense, investment, document, project, progress, profile | Adds a PDF or image up to 15 MB | Click the box or drop a file | Anyone who can add | Images are shrunk and kept. A file still over 350 KB lasts only until the tab closes |
| F4 | **বাতিল** (Cancel) / close | Forms | Leaves without saving | Click **বাতিল** (Cancel), the cross, or press Esc | Anyone who can add | Typed text is lost with no warning. Clicking outside does not close it |
| F5 | Confirmation box | Before delete or archive | Prevents accidents | Read it, then confirm or cancel | Anyone who can delete | A message at the bottom right says what happened |

## Dashboard

| ID | Option | Where | What it does | How to use it | Who | What happens after |
| --- | --- | --- | --- | --- | --- | --- |
| D1 | **সময়কাল** (Period) and **প্রকল্প** (Project) filters | Top of the dashboard | Changes the figures | Choose a period or one project. The start is **এ বছর** (This year) | A M C S V | Period figures and charts change; **আজকের অবস্থা** (Position today) ignores the period |
| D2 | **মোট প্রকল্প** (Total projects) | First block | Counts projects by status | Read it | A M C S V | None |
| D3 | Investment and expense totals | Second block | Land investment, construction investment and expenses in the period | Read it | A M C S V | None |
| D4 | **আজকের অবস্থা** (Position today) | Third block | Budget left, money owed, money in hand | Read it | A M C S V | None |
| D5 | Monthly investment and expense charts | Two panels | Money in against bills, and the monthly trend | Point at a bar for the figure | A M C S V | None |
| D6 | **যেসব প্রকল্পে নজর দরকার** (Projects requiring attention) | Right panel | Lists late, overspent or overdue projects with reasons | Click a project | A M C S V | The project opens |
| D7 | **প্রকল্পের বাজেট ব্যবহার** (Project budget utilization) | Panel | Bar is budget spent, line is work done | If the bar passes the line, spending is ahead of work | A M C S V | Clicking opens the project |
| D8 | **সামনের পরিশোধের তারিখ** (Upcoming payment deadlines) | Panel | Unpaid bills by due date | Click a bill | A M C S V | The bill opens |
| D9 | Breakdowns by category, project and location | Three panels | Where money goes and where projects are | Click a category or project | A M C S V | Its page opens |
| D10 | Recent transactions and project activity | Bottom panels | Latest money movement and changes | Click **লেজার খুলুন** (Open ledger) or **কাজের লগ** (Activity log) | A M C S V (**লেজার খুলুন** (Open ledger) not for S) | The full list opens |

## Projects

| ID | Option | Where | What it does | How to use it | Who | What happens after |
| --- | --- | --- | --- | --- | --- | --- |
| P1 | Project list | **প্রকল্প** (Projects) | All projects with progress, budget, investment and spending | Filter by status, division, district, type or archived | A M C S V (own projects) | Totals show in the last row |
| P2 | List or card view | Project list | Changes the layout | Click **তালিকা আকারে** (List view) or **কার্ড আকারে** (Grid view) | A M C S V | The layout changes |
| P3 | **প্রকল্প তৈরি করুন** (Create project): basic information | New project form | Name, type, code, status, manager, cover | Fill the name and type; the code is made from district and type | A M | Saved with the rest of the form |
| P4 | Create project: **অবস্থান** (Location) | New project form | Division, district, upazila, address, map position | Choose division first, then district, then upazila | A M | District completes the project code |
| P5 | Create project: **জমির তথ্য** (Land information) | New project form | Area, unit, price, registration and development cost, papers | Type the numbers | A M | Kept as project information only; not counted as an expense |
| P6 | Create project: **আর্থিক তথ্য** (Financial information) | New project form | Budget and first investment | Click **ওপরের জমির খরচ বসান** (Use the land costs above), then type the construction estimate | A M | Total budget is added up; **শুরুর বিনিয়োগ** (Initial investment) becomes an investment record |
| P7 | Create project: **সময়সূচি** (Timeline) | New project form | Start and completion dates | Choose dates. A completed project needs its actual date | A M | The project opens with ten construction stages at 0% |
| P8 | **প্রকল্প সম্পাদনা** (Edit project) | Project page or three-dot menu | Changes any project detail | Edit and click **প্রকল্প সংরক্ষণ করুন** (Save project) | A M | The change shows everywhere and is logged |
| P9 | **আর্কাইভ** (Archive) and **ফিরিয়ে আনুন** (Restore) | Three-dot menu in the project list | Hides a finished project without deleting it | Choose **আর্কাইভ** (Archive) and confirm. To bring it back, filter **দেখান** (Show) to archived and choose **ফিরিয়ে আনুন** (Restore) | A | It leaves lists and new forms; its money still counts in totals |
| P10 | Project page tabs | Project page | Ten sections for one project | Click a tab | A M C S V (payments tab not for S) | Only that project's records show |
| P11 | **সারসংক্ষেপ** (Overview) tab | Project page | Progress, money, breakdown, payments, information, land | Read it, or follow the links | A M C S V | Links open the matching tab |
| P12 | **খরচ** (Expenses) tab | Project page | The project's bills by category | Click a category for only those bills | A M C S V | The category page opens |
| P13 | **বাজেট** (Budget) tab | Project page | Plan against actual for land and construction | Read **কাজের তুলনায় খরচ** (Spending against work) | A M C S V | None |
| P14 | **মালামাল** (Materials) tab | Project page | Stock and movements on this site | Use **ব্যবহার এন্ট্রি** (Record use) or **মজুদ ঠিক করুন** (Adjust stock) | A M C S V (buttons A M S) | Stock changes |
| P15 | **সাপ্লায়ার** (Suppliers) tab | Project page | Suppliers to this project | Click a supplier | A M C S V | The supplier opens |
| P16 | **জনবল** (Workforce) tab | Project page | People assigned here, wages | Use **মজুরি এন্ট্রি করুন** (Record wages) or **কর্মী যোগ করুন** (Add employee) | A M C S V (buttons A M C S) | The form opens with this project chosen |
| P17 | **পরিশোধ** (Payments) tab | Project page | Dues, payments and investments of this project | Click **পরিশোধ করুন** (Pay) beside a bill | A M C V (buttons A C) | The payment form opens |
| P18 | **কাগজপত্র** (Documents) tab | Project page | This project's papers and vouchers | Click **কাগজ আপলোড করুন** (Upload document) | A M C S V (button A M C S) | The file is listed |
| P19 | **অগ্রগতি** (Progress) tab | Project page | Ten stages with percent and dates, and site updates | Read it | A M C S V | None |
| P20 | **আপডেট যোগ করুন** (Add update) | Progress tab | Reports work done, with photos | Choose the stage, type the percent and what was done | A M S | The stage moves to that percent; overall progress is recalculated |
| P21 | Edit a stage | Pencil beside a stage | Sets dates, percent and notes | Click the pencil, then **ধাপ সংরক্ষণ করুন** (Save stage) | A M S | The status is worked out from percent and dates |
| P22 | **আপডেট মুছুন** (Delete update) | Progress tab | Removes a wrong update | Click the bin and confirm | A | The note and photos go; the stage keeps its percent |
| P23 | **কাজের লগ** (Activity) tab | Project page | Who changed what in this project | Read or filter | A M C S V | None |

## Expenses

| ID | Option | Where | What it does | How to use it | Who | What happens after |
| --- | --- | --- | --- | --- | --- | --- |
| E1 | **সব খরচ** (All expenses) | **খরচ** (Expenses) | Every bill with total, paid, outstanding and overdue | Search, filter, open | A M C S V | None |
| E2 | **খরচ যোগ করুন** (Add expense) | **খরচ** (Expenses), a project, **এন্ট্রি** (Record) and other pages | Records a bill, paid or not | Choose project and category, type title, quantity, unit and price | A M C S | A bill number is given; the project's spending rises |
| E3 | **প্রাপক** (Paid to) | Expense form | Supplier, laborer, contractor or other | Choose the kind, then the name | A M C S | The bill appears under that person or company |
| E4 | **মজুদের মালামাল** (Stock material) | Expense form | Adds the quantity to the project's stock | Choose the material; name and unit fill in | A M C S | Stock rises with no second entry |
| E5 | **পরিশোধের অবস্থা** (Payment status) | Expense form, new bills only | Unpaid, part paid or paid in full | For part paid, type the paid amount | A M C S | A payment record is made with the bill |
| E6 | **পরিশোধের শেষ তারিখ** (Payment due by) | Expense form | The last date to pay | Choose a date | A M C S | Reminders appear before and after that date |
| E7 | Voucher and photos | Expense form | Keeps the paper with the bill | Type the voucher number and attach the file | A M C S | The voucher also shows under **কাগজপত্র** (Documents) |
| E8 | Bill page | Click any bill | Totals, details, payments, voucher | Read it or click **ডাউনলোড** (Download) | A M C S V | None |
| E9 | Edit a bill | Bill page or three-dot menu | Corrects a mistake | Change it and click **খরচ সংরক্ষণ করুন** (Save expense) | A M C | Totals and stock follow. The total cannot go below what is paid |
| E10 | Delete a bill | Bill page or three-dot menu | Removes a wrong bill | Click **মুছুন** (Delete) and confirm | A C | Its payments and stock go too. Refused if the stock is already used |
| E11 | **খরচের ধরন** (Categories) list | **খরচ** (Expenses) > **খরচের ধরন** (Categories) | Categories with totals | Click one for its bills | A M C S V | The category page opens |
| E12 | **ধরন তৈরি করুন** (Create category) / edit | Categories; also Settings | Adds or changes a category | Type a name, choose icon and colour | A M C S create; A M C edit | It appears in expense forms |
| E13 | **উপধরন যোগ করুন** (Add subcategory) | Three-dot menu of a main category | Splits a category | Type the name | A M C S | It shows under the main one |
| E14 | **বন্ধ করুন** (Disable) / **চালু করুন** (Enable) | Three-dot menu | Hides a category from new bills | Click it | A M C | Old bills stay |
| E15 | Delete a category | Three-dot menu | Removes an unused category | Click and confirm | A C | Refused if it has bills, subcategories or materials |

## Financial management

| ID | Option | Where | What it does | How to use it | Who | What happens after |
| --- | --- | --- | --- | --- | --- | --- |
| M1 | **সারসংক্ষেপ** (Overview) | **আর্থিক ব্যবস্থাপনা** (Financial management) | Company-wide money position and a line per project | Click a project | A M C V | Its payments tab opens |
| M2 | **বিনিয়োগ** (Investments) list | **বিনিয়োগ** (Investments) | All money put in | Search and filter | A M C V | None |
| M3 | **বিনিয়োগ এন্ট্রি করুন** (Record investment) | **বিনিয়োগ** (Investments), overview, project, **এন্ট্রি** (Record) | Records money received | Project, source, purpose, amount, date, method | A C | Available funds rise. It is not an expense |
| M4 | Edit or delete an investment | Three-dot menu | Corrects it | Choose the action | A C | Available funds change by that amount |
| M5 | **পরিশোধ** (Payments): **বিল ও বাকি** (Bills and dues) | **পরিশোধ** (Payments) | What is owed, by kind of payee | Click a payee group, or filter **অবস্থা** (Status) | A M C V | The list narrows |
| M6 | **পরিশোধ এন্ট্রি করুন** (Record payment) / **পরিশোধ করুন** (Pay) | **পরিশোধ** (Payments), a bill, a project, **এন্ট্রি** (Record) | Pays a bill in full or part | The amount due is filled in; change it for a part payment | A C | Due falls. More than the due is refused |
| M7 | **পরিশোধের হিসাব** (Payment history) | **পরিশোধ** (Payments), bill page | Every payment made | Search it | A M C V (on a bill, everyone) | None |
| M8 | **পরিশোধ মুছুন** (Delete payment) | Three-dot menu of a payment | Undoes a wrong payment. Payments cannot be edited | Delete it and record it again | A C | The amount goes back to due and to available funds |
| M9 | **লেজার** (Ledger) | **লেজার** (Ledger) | Cash book: money in, money out, running balance | Choose a period or project | A M C V | Opening and closing balance follow the period |

## Materials

| ID | Option | Where | What it does | How to use it | Who | What happens after |
| --- | --- | --- | --- | --- | --- | --- |
| S1 | **মালামালের তালিকা** (Material catalog) | **মালামাল ও মজুদ** (Materials & inventory) | Bought, used, left and average price of each material | Search or open one | A M C S V | None |
| S2 | **মালামাল যোগ করুন** (Add material) / edit | Catalog | Adds a material with unit and low stock level | Fill the form | A M S | It can be chosen in bills. The unit is fixed once stock exists |
| S3 | Delete a material | Three-dot menu | Removes an unused one | Confirm | A M | Refused if it has stock history |
| S4 | Material page | Click a material | Stock by project, bills, movements | Read it | A M C S V | None |
| S5 | **কেনাকাটা** (Purchases) and **কেনা এন্ট্রি** (Record purchase) | **কেনাকাটা** (Purchases) | Bills that brought stock in | The button opens the expense form | A M C S (V sees the list) | Bill and stock are saved together |
| S6 | **প্রকল্পের মজুদ** (Project stock) | **প্রকল্পের মজুদ** (Project stock) | What each site has left, low stock marked | Filter **মজুদের অবস্থা** (Level) to low | A M C S V | None |
| S7 | **ব্যবহার এন্ট্রি** (Record use) | **প্রকল্পের মজুদ** (Project stock), a project, **এন্ট্রি** (Record) | Takes material out as it is used | Project, material, quantity | A M S | Stock falls. More than in stock is refused |
| S8 | **মজুদ ঠিক করুন** (Adjust stock) | **প্রকল্পের মজুদ** (Project stock), a project | Corrects stock after a count, loss or damage | Add or remove, quantity, reason | A M S | Stock changes; no bill changes |
| S9 | **মজুদের ওঠানামা** (Movements) | **মজুদের ওঠানামা** (Movements) | Every quantity in and out | Search or filter | A M C S V | None |
| S10 | **এন্ট্রি মুছুন** (Delete movement) | Three-dot menu | Undoes a wrong use or correction | Confirm | A M | Stock returns to what it was. A purchase is corrected from its bill |

## Suppliers

| ID | Option | Where | What it does | How to use it | Who | What happens after |
| --- | --- | --- | --- | --- | --- | --- |
| U1 | Supplier list | **সাপ্লায়ার** (Suppliers) | Purchases, paid and outstanding for each | Filter **ব্যালেন্স** (Balance) to money owed | A M C S V | None |
| U2 | **সাপ্লায়ার যোগ করুন** (Add supplier) / edit | Supplier list or page | Saves contact and business details | Fill the form | A M C | It can be chosen in bills |
| U3 | Supplier page | Click a supplier | Contact, materials, projects, purchases, payments, vouchers | Click the tabs | A M C S V | None |
| U4 | Delete a supplier | Three-dot menu | Removes one without bills | Confirm | A | Refused if it has bills |

## Workforce

| ID | Option | Where | What it does | How to use it | Who | What happens after |
| --- | --- | --- | --- | --- | --- | --- |
| W1 | **কর্মী** (People) list | **কর্মী ও জনবল** (Employees & workforce) | Staff, project, wage and status | Search and filter | A M C S V | None |
| W2 | **কর্মী যোগ করুন** (Add employee) / edit | People list, project tab | Saves a person with daily wage or monthly salary | Fill the form | A M C S add; A M S edit | An ID is given; the person appears in attendance |
| W3 | Person page | Click a name | Details, recent attendance, wages | Read it | A M C S V | None |
| W4 | Delete or make inactive | Three-dot menu / edit form | Removes someone who left | With wage records, choose **নিষ্ক্রিয়** (Inactive) instead of deleting | Delete A; inactive A M S | Inactive people leave the attendance list |
| W5 | Mark attendance | **হাজিরা** (Attendance) | Present, half day, absent or leave | Choose the project, then click one beside each name | A M C S | Saved at once; it can be changed by clicking another |
| W6 | **বাকিদের উপস্থিত করুন** (Mark the rest present) | **হাজিরা** (Attendance) | Marks everyone left as present | Click it after marking the absent ones | A M C S | Shows only while someone is unmarked |
| W7 | Change the date | **হাজিরা** (Attendance) | Opens another day | Use the arrows or the date box | A M C S V | Future days cannot be opened |
| W8 | **মজুরি** (Wages) list | **মজুরি** (Wages) | All wage records with paid and due | Search and filter | A M C S V | None |
| W9 | **মজুরি এন্ট্রি করুন** (Record wages) | **মজুরি** (Wages), a person, a project, **এন্ট্রি** (Record) | Records wages or salary | Choose the person; days, rate and total fill in from this month's attendance | A M C S | Saved as a Labor expense, so do not add it again as a bill |

## Documents

| ID | Option | Where | What it does | How to use it | Who | What happens after |
| --- | --- | --- | --- | --- | --- | --- |
| C1 | Document list | **কাগজপত্র** (Documents) | Uploaded papers plus vouchers from bills and investments | Search and filter | A M C S V | None |
| C2 | **কাগজ আপলোড করুন** (Upload document) | **কাগজপত্র** (Documents), a project, **এন্ট্রি** (Record) | Keeps deeds, approvals and drawings | File, title, category, project | A M C S | It is listed |
| C3 | **প্রিভিউ** (Preview) and **ডাউনলোড** (Download) | Three-dot menu | Opens or saves a file | Choose the action | A M C S V | Sample records have no real file, so a drawn sheet shows |
| C4 | Edit or delete a document | Three-dot menu | Corrects or removes it | Choose the action | Edit A M C; delete A | Vouchers are changed from their bill |
| C5 | **বিল খুলুন** (Open bill) | Three-dot menu of a voucher | Goes to the bill | Click it | A M C S V | The bill opens |

## Reports

| ID | Option | Where | What it does | How to use it | Who | What happens after |
| --- | --- | --- | --- | --- | --- | --- |
| R1 | Report list | **রিপোর্ট ও বিশ্লেষণ** (Reports & analytics) | Ten reports in three groups | Click one | A M C V | The report opens |
| R2 | **প্রকল্পভিত্তিক খরচ** (Project-wise expenses) | Reports | Bills, paid and due for each project | Filter if needed | A M C V | None |
| R3 | **ধরনভিত্তিক খরচ** (Category-wise expenses) | Reports | What the money was spent on | Filter if needed | A M C V | None |
| R4 | **সাপ্লায়ারভিত্তিক কেনাকাটা** (Supplier-wise purchases) | Reports | Purchases and balance per supplier | Filter if needed | A M C V | None |
| R5 | **মালামাল কেনাকাটা** (Material purchases) | Reports | Quantity, average price, value | Filter if needed | A M C V | None |
| R6 | **মাসিক খরচ** (Monthly expenses) | Reports | Month by month | Filter if needed | A M C V | None |
| R7 | **বার্ষিক হিসাব** (Yearly financials) | Reports | Year totals and closing cash | Filter if needed | A M C V | None |
| R8 | **বকেয়া পরিশোধ** (Outstanding payments) | Reports | Unpaid bills and how late | Filter if needed | A M C V | None |
| R9 | **বাজেট বনাম প্রকৃত খরচ** (Budget vs actual) | Reports | Plan against cost | Filter if needed | A M C V | None |
| R10 | **এলাকাভিত্তিক বিনিয়োগ** (Location-wise investment) | Reports | Investment by division and district | Filter if needed | A M C V | None |
| R11 | **প্রকল্পের অগ্রগতি** (Project progress) | Reports | Work done against time and money | Filter if needed | A M C V | None |
| R12 | **প্রিন্ট** (Print) | Each report | Prints or saves as PDF | Click it and choose the printer | A M C V | Prints in light colours without menus |

## Users, settings and records

| ID | Option | Where | What it does | How to use it | Who | What happens after |
| --- | --- | --- | --- | --- | --- | --- |
| A1 | **ব্যবহারকারী** (Users) list | **ব্যবহারকারী ব্যবস্থাপনা** (User management) | Who can use the app, role and projects | Search and filter | A | None |
| A2 | **ব্যবহারকারী তৈরি করুন** (Create user) | **ব্যবহারকারী** (Users) | Adds a user | Name, email, phone, role, projects | A | They appear in **যাঁর হয়ে অ্যাপ দেখবেন** (View the app as). No email is sent and no password is made |
| A3 | **প্রবেশাধিকার সম্পাদনা** (Edit access) | Three-dot menu | Changes role, projects or active state | Edit and save | A | Applies at once. You cannot switch off yourself |
| A4 | Delete a user | Three-dot menu | Removes a user | Confirm | A | Past entries stay in the log. One active Super Admin must remain |
| A5 | **ভূমিকা ও অনুমতি** (Roles & permissions) | **ভূমিকা ও অনুমতি** (Roles & permissions) | Shows what each role may do | Click a role | A | None |
| A6 | **ভূমিকা তৈরি করুন** (Create role) | **ভূমিকা ও অনুমতি** (Roles & permissions) | Makes a role with chosen permissions | Name it and tick the boxes | A | It can be given to users |
| A7 | **অনুমতি সম্পাদনা** (Edit permissions) | **ভূমিকা ও অনুমতি** (Roles & permissions) | Changes a role | Tick and save. **সুপার অ্যাডমিন** (Super Admin) cannot be changed | A | Applies to everyone with that role |
| A8 | Delete a role | **ভূমিকা ও অনুমতি** (Roles & permissions) | Removes a role you made | Confirm | A | Refused for default roles and roles with users |
| A9 | **প্রতিষ্ঠানের তথ্য** (Company profile) | **সেটিংস** (Settings) | Name, logo and contact | Edit and click **পরিবর্তন সংরক্ষণ করুন** (Save changes) | A | Name and logo show in the menu and on vouchers |
| A10 | **ভাষা ও থিম** (Language and theme) | **সেটিংস** (Settings) | Same choices as the top bar, plus follow the device | Choose one | A (others use the top bar) | Changes at once |
| A11 | **মুদ্রা, তারিখ ও জমি** (Currency, dates and land) | **সেটিংস** (Settings) | How money, dates and land are shown | Choose and save | A | Display only; amounts are not converted |
| A12 | **মাপের একক** (Measurement units) | **সেটিংস** (Settings) | Adds or removes units | Type and click **যোগ করুন** (Add) | A | It appears in forms. A unit in use cannot be removed |
| A13 | **খরচের ধরন** (Expense categories) in settings | **সেটিংস** (Settings) | The same list as under expenses | As E11 to E15 | A | Same as there |
| A14 | **প্রকল্পের ধরন** (Project types) | **সেটিংস** (Settings) | Adds or removes types | Type and click **যোগ করুন** (Add) | A | It appears in the project form |
| A15 | **যেসব বিভাগে কাজ করেন** (Divisions you work in) | **সেটিংস** (Settings) > **অবস্থান** (Locations) | Limits the divisions offered | Tick or untick | A | New projects offer only these |
| A16 | **বাড়তি উপজেলা ও থানা** (Extra upazilas and thanas) | **সেটিংস** (Settings) > **অবস্থান** (Locations) | Adds a missing place | Choose the district, type the name, click **যোগ করুন** (Add) | A | It appears in the project form |
| A17 | **কোন বিষয়ে জানাবে** (What to notify about) | **সেটিংস** (Settings) > **নোটিফিকেশন** (Notifications) | Turns six kinds of alert on or off | Click the switch | A | Applies to everyone |
| A18 | **কখন জানাবে** (When to notify) | **সেটিংস** (Settings) > **নোটিফিকেশন** (Notifications) | Budget percent and days before a date | Type a number and press Enter | A | Alerts are worked out again |
| A19 | **আপনার প্রোফাইল** (Your profile) | Account menu; **সেটিংস** (Settings) | Own name, email, phone and photo | Edit and click **পরিবর্তন সংরক্ষণ করুন** (Save changes) | A M C S V | The name changes everywhere |
| A20 | **নমুনা তথ্য ফিরিয়ে আনুন** (Restore sample data) | **সেটিংস** (Settings) > **নমুনা তথ্য** (Sample data) | Wipes all changes and brings back the samples | Click and confirm | A | Everything you entered is gone for good |
| L1 | **কাজের লগ** (Activity log) | Account menu | Who changed what and when | Search or filter | A M C S V (own projects) | None |
| L2 | **নোটিফিকেশন** (Notifications) page | Bell > all notifications | All alerts by kind | Click one, or **সব পঠিত করুন** (Mark all read) | A M C S V | An alert goes away once its cause is fixed |
