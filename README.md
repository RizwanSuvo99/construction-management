# construction-management

A management dashboard for a construction company running several projects across Bangladesh: projects, land, investments, expenses, payments, stock, suppliers, workforce, documents and reports.

This is the frontend only. There is no server, database or real sign-in. The app starts with sample data and keeps your changes in the browser's `localStorage`, so clearing site data removes them. To go back to the sample data, open **Settings > Sample data**.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm run lint
npm run check:translations   # lists text without a Bangla translation
```

## How it is organised

| Folder | Contents |
| --- | --- |
| `src/app` | Routes. Each page sets its title and renders one feature component. |
| `src/features` | Screens and forms, grouped by module. |
| `src/components` | `ui` (shadcn/ui), `shared`, `forms`, `charts` and `layout`. |
| `src/services` | The only code that writes data. Checks permissions and business rules. |
| `src/lib/books.ts` | Every financial calculation: totals, dues, stock, ledger. |
| `src/data` | Sample data and the list of divisions, districts and upazilas. |
| `src/store` | In-memory database state and the open form. |
| `src/i18n` | Bangla dictionary and the `t()` function. |
| `src/types` | Interfaces for every record. |

## How the money works

- **Investment** is money received into a project, for land or for construction.
- **Expense** is a bill. It counts as spent on its date, whether or not it is paid.
- **Payment** is money paid against a bill. A bill can have several.
- Outstanding = bills − payments. Available funds = investments − payments. Remaining budget = budget − bills.
- Paid, due and status are always calculated, never stored.
- Wages are Labor expenses linked to an employee. Material purchases are expenses that also add stock, so nothing is counted twice.
- The ledger is a cash book: it lists investments and payments. Unpaid bills are not in it.

## Language and theme

The app runs in English or Bangla, with a light, dark or device-matched theme. Both are switched from the top bar, the account menu or **Settings > Language and theme**, and are remembered per browser.

- Wrap interface text in `t("English text {0}", value)` and add the Bangla to `src/i18n/bn`. The English sentence is the key.
- Records are stored in English or as typed. Built-in choices such as units, statuses, categories and places are translated when shown. Names and notes people type are not translated.
- Colours come from the tokens in `src/app/globals.css`, which has one set for each theme. Printed pages and voucher previews always use the light set.

## Connecting a backend

Services read and write through the `DataSource` interface in `src/services/data-source.ts`. The current implementation, `mock-data-source.ts`, uses `localStorage`. Write one that calls your API and swap it in `src/services/client.ts`; the screens do not need to change.

Two things to plan for:

- The app loads all records at start and filters them in the browser. A large company will need server-side paging.
- Roles only hide and block things in the interface. The server must enforce permissions itself. The "View the app as" menu is a stand-in for signing in.

Uploaded files are stored as data in the browser, so space is limited. Files in the sample data have names and sizes but no real contents; their previews are drawn from the record.
