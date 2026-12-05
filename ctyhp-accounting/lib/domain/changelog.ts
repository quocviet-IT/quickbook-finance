/**
 * What changed, release by release.
 *
 * Written by hand when work ships, in the words of the screen rather than of
 * the commit. It exists because of one report: staff opened a page they use
 * every day, found a control somewhere else, and thought the software had
 * broken. A list of commit subjects would not have helped them.
 *
 * Typed data rather than prose so a test can prove every screen it names still
 * exists — a changelog that links to a renamed page is worse than one that
 * links to nothing.
 */

import { currentVersionName } from "./version-name";

export type ChangeKind = "added" | "changed" | "fixed";

export const CHANGE_KIND_LABEL: Record<ChangeKind, string> = {
  added: "Added",
  changed: "Changed",
  fixed: "Fixed",
};

export interface ChangeEntry {
  kind: ChangeKind;
  /** What a user notices, in the words they would use for it. */
  title: string;
  /** Why it changed, or what to do differently now. */
  detail?: string;
  /** The screen it happened on. Proven to exist by a test. */
  route?: string;
}

export interface Release {
  version: string;
  /** YYYY-MM-DD. */
  date: string;
  /** One line: what this release is about. */
  headline: string;
  changes: ChangeEntry[];
}

/**
 * Newest first. That is the order they are read in, so it is the order stored.
 *
 * Versions are named as lib/domain/version-name says: v3.0, v3.0.1, v3.0.2
 * from 3 November 2026, two digits after the point before it (2.98, 2.99).
 */
export const RELEASES: Release[] = [
  {
    version: "3.0.50",
    date: "2026-12-05",
    headline: "Sign out now signs out of this browser only, so it no longer signs out everyone else using the account.",
    changes: [
      {
        kind: "fixed",
        title: "Signing out on one device no longer signs out every other",
        detail:
          "Sign out used to end every session the account held, on every browser and phone. When several people use the same account, one of them signing out at the end of the day sent everyone else to the sign-in screen, in the middle of whatever they were doing. Sign out now ends this browser's session only. The same holds for Sign out on the no-company page, on the two-step sign-in page, and for Sign in as someone else. One Book has no idle time-out: a session lasts until it is signed out.",
      },
      {
        kind: "added",
        title: "Sign out everywhere",
        detail:
          "The account menu has Sign out everywhere, for a lost device or a password someone else may know. It asks first, and says that every browser and phone signed in with the account, including anyone else using it, will have to sign in again.",
      },
    ],
  },
  {
    version: "3.0.49",
    date: "2026-12-05",
    headline: "Every month-end pack issued is kept, and the sets of reports you issue can be named.",
    changes: [
      {
        kind: "added",
        title: "Each pack issued is kept",
        detail:
          "Pressing Build pack still downloads the PDF, and now also keeps it in Reports › Saved, under the source Month-end pack, exactly as it went out. Reports › Month-end pack lists every pack issued, newest first: the month, the named pack it came from, how many reports and pages, whether the ties on its cover held, who issued it and when, and a button to download it again. A pack that cannot be kept, such as one over the 10 MB Saved Reports holds, is still downloaded, and the screen says why it was not kept.",
        route: "/reports/month-end-pack",
      },
      {
        kind: "added",
        title: "Named packs",
        detail:
          "Tick the reports you issue together and save them as a pack with a name, such as Board pack. Choosing the pack ticks its reports again. A pack can be renamed, given different reports or removed; packs already issued keep the name they were issued under. Naming a pack needs the Manage supporting documents permission, as issuing does.",
        route: "/reports/month-end-pack",
      },
      {
        kind: "changed",
        title: "The month a pack opens on has entries in it",
        detail:
          "The screen opens on the oldest month that has ended and is still open, as before, but now skips any month before the books' first entry. A company whose accounting periods start before its first entry no longer opens on an empty month with every figure on the cover at $0.00.",
        route: "/reports/month-end-pack",
      },
    ],
  },
  {
    version: "3.0.48",
    date: "2026-12-05",
    headline: "The month-end pack: a month's reports as one PDF, with a cover that says how they tie.",
    changes: [
      {
        kind: "added",
        title: "Reports › Month-end pack",
        detail:
          "Choose a month and the reports once, press Build pack, and the month's reports come as one PDF: a cover, a contents page with each report's first page, and every report after it with the company, the report, the month and the basis at the top of each page and Page X of Y at the foot. Nine reports are chosen to start with: Profit and Loss (the month and the year to date), Balance Sheet, Statement of Cash Flows, Trial Balance, both agings, the Reconciliation Report, the month's close checklist and the Exception Report. Sales Tax Liability, the Journal Report, the General Ledger and Voided and Reversed Entries can be added. This browser remembers the choice. Building a pack needs the Manage supporting documents permission.",
        route: "/reports/month-end-pack",
      },
      {
        kind: "added",
        title: "The pack is read at one moment, and its cover says how it ties",
        detail:
          "Every report in a pack is read in the same request, so none is a day later than the rest. The cover checks what the chosen reports allow: the Trial Balance's debits against its credits, the Profit and Loss for the year against the Balance Sheet's current year earnings, and the Statement of Cash Flows' ending cash against the cash accounts on the Balance Sheet. A tie that does not hold says what it is out by on each side; it does not stop the pack. A report that cannot be read is listed with the reason, and the rest of the pack is issued.",
        route: "/reports/month-end-pack",
      },
      {
        kind: "changed",
        title: "The agings and the Exception Report in a pack say what they show",
        detail:
          "An aging lists each invoice or bill dated on or before the day it is run for, at what is still open on it today, so one paid since is not listed. In a pack for a past month that total is not the month-end balance, and the aging says so under its table. The cover does not compare it with the Balance Sheet for that reason. Some of the Exception Report's checks look over all of the books, such as a check number used twice, so in a pack it counts the rows dated outside the month and says why they are there. A report with nothing in the month says so under its column headings.",
        route: "/reports/ar-aging",
      },
    ],
  },
  {
    version: "3.0.47",
    date: "2026-12-05",
    headline: "Month-end close is on the Dashboard by default, says how long a month has been left open, and asks why before a month closes with steps undone.",
    changes: [
      {
        kind: "changed",
        title: "Month-end close is on the Standard and Owner Dashboards",
        detail:
          "The Month-end close card was only in the Accountant layout, so most people never saw that months were left open. It is now in the Standard and Owner layouts too, wide, beside Insights or Sales; profit and loss is wide below it. A layout you arranged yourself is unchanged; choose Standard in Customize to get the new one.",
        route: "/dashboard",
      },
      {
        kind: "changed",
        title: "Months not closed says how long, and warns once a month behind",
        detail:
          "Needs attention says how many days ago the oldest open month ended, for example “The oldest, January 2026, ended 308 days ago”. Once the month after it has ended too, the row is a warning instead of information. The Month-end close card and the close screen on Accounting say the same: “ended 308 days ago”.",
        route: "/dashboard",
      },
      {
        kind: "added",
        title: "A year with no accounting periods is named",
        detail:
          "When the current fiscal year has no accounting periods, Needs attention says so — “No accounting periods for 2026” — and Set up opens Accounting periods. Without periods no month can be checked or closed.",
        route: "/settings/periods",
      },
      {
        kind: "added",
        title: "The close checklist asks whether transfers are booked as transfers",
        detail:
          "A new step looks for money moved between your own bank accounts in the month being closed and booked to income, an expense, a loan or equity, the same check the Exception Report makes. It is outstanding when it finds any, with how many and how much.",
        route: "/accounting?mode=close",
      },
      {
        kind: "changed",
        title: "A month with checklist steps not done closes only with a reason",
        detail:
          "Closing a month whose checklist still has steps outstanding now asks why it may close anyway, on Accounting and in Accounting periods alike, and lists the steps. Without that reason the close is refused. The reason is kept with the close, after the close's own reason, and shows in the Month-End Close Log. The trial balance and control accounts keep their own rule: a written explanation of any difference.",
        route: "/settings/periods",
      },
    ],
  },
  {
    version: "3.0.46",
    date: "2026-12-05",
    headline: "The Exception Report asks four more questions: transfers booked as income, expenses or a loan, round-figure journal entries, bills with no document, and names entered twice.",
    changes: [
      {
        kind: "added",
        title: "Transfers booked through income, an expense or a loan",
        detail:
          "The Exception Report now finds money that left one of your bank accounts and arrived in another of them, the same amount within three days, where at least one side was booked to income, an expense, a loan or equity instead of to the other bank account. Booked that way, a transfer inflates sales and costs, or runs a loan up and down. The pairs are grouped by how each side was booked, for example Shareholder Loan on both sides; open a group to see each transfer, with the confirmation number both bank lines carry when there is one, and click an entry number to open the entry. Pairs under $1,000 are left out, and a line that could pair with more than one other line is not guessed at. A transfer routed through a clearing account is not listed.",
        route: "/reports/exceptions",
      },
      {
        kind: "added",
        title: "Round-figure journal entries",
        detail:
          "Posted manual journal entries for an exact multiple of $1,000, from $5,000, that touch no bank, card or clearing account. These are usually adjusting entries, and a round figure is often an estimate worth a note. Entries since reversed are left out. The starting amount can be changed in the bar above the report, and this browser remembers it.",
        route: "/reports/exceptions",
      },
      {
        kind: "added",
        title: "Bills and expenses with no document attached",
        detail:
          "Posted bills and expenses from $2,500 in the period that have no document attached, largest first. Click a line to open its entry. The starting amount can be changed in the bar above the report. A role that cannot see attached documents is told so on this check, rather than shown every bill as missing its document.",
        route: "/reports/exceptions",
      },
      {
        kind: "added",
        title: "Customers or vendors entered twice",
        detail:
          "Customers, or vendors, whose names are the same once capitals, punctuation, spacing and endings such as Inc, LLC or Co are set aside, inactive ones included. A customer and a vendor with the same name are not listed, since one business often both buys and sells.",
        route: "/reports/exceptions",
      },
      {
        kind: "changed",
        title: "The Exception Report runs seventeen checks, and the export carries all of them",
        detail:
          "Checks run now reads 17. The PDF, Excel and CSV exports have a row for each new check, including Nothing found. The Month-end close card on the Dashboard is unchanged and does not wait for the new checks.",
        route: "/reports/exceptions",
      },
    ],
  },
  {
    version: "3.0.45",
    date: "2026-11-17",
    headline: "Table headings stay in view, report labels are easier to read, and forms show which fields are required.",
    changes: [
      {
        kind: "fixed",
        title: "Column headings stay at the top as you scroll a long list",
        detail:
          "Invoices, Customers, Payments, Fixed assets, Banking and the other long lists were meant to keep their column headings in view while you scroll, but the headings scrolled away with the rows. On a computer they now stay just under the search and filter bar, which stays at the top as before. On a phone the filter bar now scrolls away with the page, because it was half hidden behind the top bar and took much of the screen, and the column headings stay under the top bar.",
        route: "/invoices",
      },
      {
        kind: "changed",
        title: "Report labels are larger and no longer in capitals",
        detail:
          "Small labels such as \"ACCRUAL BASIS · USD\", the figures above a report, report column headings, section rows and the Settings group titles were 10px capitals. They are now 12px and written normally, as in \"Accrual basis · USD\". Section rows such as Assets and Liabilities are the size of the rows under them. No figure changed.",
        route: "/reports",
      },
      {
        kind: "changed",
        title: "The customer statement shows how to reach you",
        detail:
          "The Customer Statement now prints the company's address, phone and email under its name, on screen and in its PDF, as invoices do. They come from Settings › Company.",
        route: "/reports/customer-statement",
      },
      {
        kind: "changed",
        title: "Required fields are marked, and Save takes you to the first one missing",
        detail:
          "Forms across the app now put a red asterisk on each required field. When something is missing or wrong, Save moves to that field and puts the cursor in it, instead of leaving you on the button to look for the red text.",
        route: "/bills",
      },
    ],
  },
  {
    version: "3.0.44",
    date: "2026-11-17",
    headline: "Bills opens with what is overdue, says how late each is, and keeps every row to one line.",
    changes: [
      {
        kind: "changed",
        title: "Overdue bills come first",
        detail:
          "Bills used to open in the order they were read, so the bill longest past due could be anywhere in the list. It now opens as Invoices does: overdue bills (the oldest due date first), then those due within a week, then drafts waiting to be posted, then the rest, newest first. Clicking a column heading sorts by that column.",
        route: "/bills",
      },
      {
        kind: "changed",
        title: "The status says how late, and every row is one line",
        detail:
          "An overdue bill's status reads \"200 days late\" and one due within a week reads \"Due in 5 days\" or \"Due today\"; others show their own status. The vendor's reference now follows the vendor's name on the same line, and the journal entry the bill posted is in the row's menu, so each row is one line.",
        route: "/bills",
      },
      {
        kind: "changed",
        title: "Status tabs with counts",
        detail:
          "The status filter is now a row of tabs that show how many bills each holds: All, Overdue, Draft, Open, Partially paid, Paid and Void.",
        route: "/bills",
      },
    ],
  },
  {
    version: "3.0.43",
    date: "2026-11-17",
    headline: "Undo import is no longer blocked by a match Banking only suggested.",
    changes: [
      {
        kind: "fixed",
        title: "A statement import can be undone while its lines have only suggested matches",
        detail:
          "Banking suggests a match for a line as soon as it is imported, and Undo used to count that suggestion as a match, so an import could not be undone almost from the start. Only a line that is matched, coded or ignored, or has an approved match, now stops the undo; suggested and rejected matches go with their lines. A line the ledger points at still has to be unmatched first, as before.",
        route: "/banking",
      },
    ],
  },
  {
    version: "3.0.42",
    date: "2026-11-17",
    headline: "Next.js updated to 16.4.6 with its security fix.",
    changes: [
      {
        kind: "changed",
        title: "Next.js updated to 16.4.6 with its security fix",
        detail:
          "The fix (GHSA-mfr8-8qww-v76h) is for a cache feature OneBook does not use, so no screen or figure changes. It keeps the app on a version with no known advisory.",
      },
    ],
  },
  {
    version: "3.0.41",
    date: "2026-11-17",
    headline: "More periods on the dashboard, a year of cash flow, and a forecast up to 90 days ahead.",
    changes: [
      {
        kind: "added",
        title: "Profit and loss, Expenses and Sales can show the last 3 months, the last 12 months or last year",
        detail:
          "The period list on each of these cards now also offers Last 3 months, Last 12 months and Last year. They are whole months, so the month in progress is never part of them, and each is compared with the same length of time just before it; Last year is your previous fiscal year. The figures are the Profit and Loss report's over the same dates. The bars under Profit and loss and Sales still show the last six months.",
        route: "/dashboard",
      },
      {
        kind: "added",
        title: "Cash flow can show the last 12 months",
        detail:
          "Choose Last 6 months or Last 12 months at the top of the Cash flow card. The chart draws cash at each month end and money in and out for every month chosen; when twelve months do not fit across, every other month is named, and pointing at a month still shows its figures.",
        route: "/dashboard",
      },
      {
        kind: "added",
        title: "The cash forecast looks 30, 60 or 90 days ahead, and Invoices and Bills show what falls due in 7 or 30 days",
        detail:
          "Beside the forecast on Cash flow, choose Next 30 days, Next 60 days or Next 90 days: cash today, plus the invoices and less the bills due by then, gives the projected cash, and the dashed point on the chart moves with it. On Invoices and Bills, choose Due in 7 days or Due in 30 days to see what falls due in that time and what comes after it. The figure above the tabs and Needs attention still speak of the next 7 days.",
        route: "/dashboard",
      },
      {
        kind: "changed",
        title: "Each card keeps your choice of period",
        detail:
          "The period, months, forecast or due window you choose on a card is kept for you in this company, and the dashboard opens with it next time. Other people keep their own. Expenses has one choice for Overview and Money out.",
        route: "/dashboard",
      },
    ],
  },
  {
    version: "3.0.40",
    date: "2026-11-16",
    headline: "Money in and money out leave out transfers between your own bank accounts, and the dashboard loads in the shape you arranged.",
    changes: [
      {
        kind: "changed",
        title: "Money in and money out no longer count a transfer between two of your own bank accounts",
        detail:
          "Moving money from one of your bank accounts to another is neither money in nor money out of the business, but the Cash flow card counted it on both sides. It is now left out of both, and the card says so under the chart; cash on hand and its change each month stay the same. If the transfers cannot be read, the card shows money in and money out as before and says that transfers count on both sides.",
        route: "/dashboard",
      },
      {
        kind: "changed",
        title: "While the dashboard loads, its outline follows the Overview you arranged",
        detail:
          "The grey outline shown while the dashboard is read now has the cards you chose for the Overview, in your order and at your widths, so the page no longer jumps when it arrives. It follows the layout you last saved in this company on this browser; until you have opened the dashboard once, it is the Standard layout.",
        route: "/dashboard",
      },
    ],
  },
  {
    version: "3.0.39",
    date: "2026-11-16",
    headline: "Customize the dashboard's Overview, hide its amounts with Privacy, and keep a watchlist of accounts.",
    changes: [
      {
        kind: "added",
        title: "Customize the Overview: choose its cards, their order and their width, or start from Standard, Owner or Accountant",
        detail:
          "Customize, at the top of the dashboard, opens the Overview tab with a list of every card. Tick the ones to show, move them with the arrows or by dragging the cards, and make each one wider or narrower from the bar above it, or start from Standard, Owner or Accountant. Save layout keeps it for you in this company; other people keep their own, and the other three tabs stay as they are.",
        route: "/dashboard",
      },
      {
        kind: "added",
        title: "Privacy hides every amount on the dashboard until you turn it off",
        detail:
          "With Privacy on, the figures, cards, tables and charts show dots in place of every amount, so the dashboard can stay open on a screen others can see. Counts, dates, percentages and names stay, and the charts keep their shapes. It stays on for you in this company until you turn it off.",
        route: "/dashboard",
      },
      {
        kind: "added",
        title: "An account watchlist: up to 10 accounts with this month, last month and their Chart of Accounts balance",
        detail:
          "Banking and close has a new Account watchlist card; you can add it to the Overview too. Choose up to 10 accounts from the chart: each shows its activity this month and last month, and the same balance the Chart of Accounts shows for it. The list is yours alone.",
        route: "/dashboard",
      },
    ],
  },
  {
    version: "3.0.38",
    date: "2026-11-14",
    headline: "The dashboard is rebuilt around four figures and four tabs, and says how far the books are posted.",
    changes: [
      {
        kind: "changed",
        title: "Four figures on top, then Overview, Money in, Money out, and Banking and close",
        detail:
          "Cash on hand, net income this month, what customers owe you and what you owe sit in one band above four tabs, each with six months beside it and a link to its report. Overview has cash flow, Needs attention, profit and loss, expenses and insights; Money in has invoices, recent payments, sales and aging; Money out has bills and expenses; Banking and close has the bank accounts, the month-end close and recent accounting activity. Each tab shows how many things wait on it, and the tab you choose stays in the address.",
        route: "/dashboard",
      },
      {
        kind: "added",
        title: "A note says how far the books are posted, and a month not entered yet is shown as not posted instead of zero",
        detail:
          "The top of the page says the last day posted, the last bank line imported and the last month closed. When nothing has been posted since before last month it says so, and the charts show the months not entered yet as Not posted rather than as months with nothing in them.",
        route: "/dashboard",
      },
      {
        kind: "added",
        title: "A 30-day cash projection from invoices and bills due, and what customers owe longest",
        detail:
          "Cash flow adds the invoices and takes away the bills due in the next 30 days from cash today, and says which overdue invoices and bills it leaves out. Invoices lists the customers who have owed longest, and Bills the next bills to pay.",
        route: "/dashboard",
      },
      {
        kind: "changed",
        title: "Each part of the dashboard loads and fails on its own",
        detail:
          "A part that cannot be read says so in its own card, with Retry, and the rest of the page stays as it is. Needs attention and the month-end close load after the figures, so they never hold them up.",
        route: "/dashboard",
      },
    ],
  },
  {
    version: "3.0.36",
    date: "2026-11-14",
    headline: "A month already reconciled is not reconciled a second time, and Import statement says what is already here before it imports.",
    changes: [
      {
        kind: "fixed",
        title: "A second reconciliation for a month already reconciled is refused",
        detail:
          "New reconciliation could be started for an ending date the account was already reconciled to, and with nothing ticked its difference read $0.00, so it could be completed: the same month signed off twice. It moved no money, but it is now refused. New reconciliation greys out the dates on or before the last completed reconciliation and says where the account is reconciled to, and a reconciliation that ends on or before another completed one cannot be completed. To change a reconciled month, reopen its reconciliation, as before.",
        route: "/banking/reconcile",
      },
      {
        kind: "changed",
        title: "Import statement counts only the lines that are new",
        detail:
          "Importing a statement already imported into the account offered \"Import 4 lines\", then imported none and said so afterwards. The dialog now says before the import how many lines are already in Bank Transactions for the account, the button counts only the new ones (\"Import 2 new lines\"), and a statement with nothing new reads \"Nothing new to import\" and cannot be sent. Importing a statement into a reconciliation is unchanged: there it pairs the lines with the books, whether or not they are already here.",
        route: "/banking",
      },
    ],
  },
  {
    version: "3.0.35",
    date: "2026-11-14",
    headline: "Bank Transactions and General Ledger have a Columns button: move and resize columns with buttons, from the keyboard too, as well as by dragging.",
    changes: [
      {
        kind: "added",
        title: "A Columns button to arrange columns without dragging",
        detail:
          "On Bank Transactions you can drag a column heading to move it and drag its edge to make it wider or narrower, and on General Ledger you can resize. That took a mouse held steady. Now each table has a Columns button that opens the columns in order, each with Move left and Move right (Bank Transactions) and Narrower and Wider, one step a press, usable with the keyboard and read out by a screen reader. Reset columns puts them back as they came. Dragging still works as before.",
        route: "/banking",
      },
    ],
  },
  {
    version: "3.0.34",
    date: "2026-11-14",
    headline: "On Permissions, switches no longer save as they move: change what you need, look it over, then Save changes.",
    changes: [
      {
        kind: "changed",
        title: "Permissions are saved with Save changes",
        detail:
          "Each switch on the permission matrix used to save the moment it moved, so a slip of the mouse took a permission away from everyone in that role at once. Now a switch you change is ringed and its row marked Unsaved, the foot of the page counts the unsaved changes, and nothing is saved until you press Save changes. Save lists every change first, such as Accountant gets Approve bills or Sales loses Manage items, and asks you to confirm. Discard changes puts the matrix back as it is saved, and leaving the page with changes asks first. If the server refuses a change, the others are saved and the refused one stays marked, with the reason beside Save.",
        route: "/settings/permissions",
      },
    ],
  },
  {
    version: "3.0.33",
    date: "2026-11-14",
    headline: "When the reconciliation screen cannot read something, it says which part, why, and offers Retry, instead of a passing Failed.",
    changes: [
      {
        kind: "fixed",
        title: "The reconciliation screen says which part could not be read",
        detail:
          "The screen reads five things on its own: the reconciliation's figures, the statement lines, the book lines, the account's earlier reconciliations, and what Add all would add. When one of them could not be read, it used to say Failed in a message that was gone in seconds, and that part of the screen looked empty, as if the statement had no lines or the account nothing to tick. Now that part says it could not be read, gives the reason, and has Retry. Whatever it had already read stays on screen, marked as possibly out of date, and an empty table says Not read rather than nothing there.",
        route: "/banking/reconcile",
      },
    ],
  },
  {
    version: "3.0.32",
    date: "2026-11-14",
    headline: "Each browser tab says which screen it is, Invoices · One Book, and a customer's or purchase order's tab names it.",
    changes: [
      {
        kind: "changed",
        title: "Browser tabs are named after their screen",
        detail:
          "Every tab used to say One Book, so with Invoices, Customers and a report open side by side they could not be told apart, and a screen reader announced the same words on every page. Each tab now names its screen in the words of the menu, such as Invoices · One Book or Balance Sheet · One Book. A record's page names the record first: a customer's name, a purchase order's or stock count's number, the account and date of a reconciliation, the title of a guide or a statement file.",
        route: "/invoices",
      },
    ],
  },
  {
    version: "3.0.31",
    date: "2026-11-14",
    headline: "The side menu and the Report Center's cards are no longer underlined.",
    changes: [
      {
        kind: "fixed",
        title: "Underlines only on links inside a sentence",
        detail:
          "3.0.30 underlined links inside a sentence, but it also caught every item of the side menu and the title of every card on the Report Center, which are links that stand on their own. They are back to how they were. A link in a sentence, such as the journal entry under a bill or Set the work policy, stays underlined.",
        route: "/reports",
      },
    ],
  },
  {
    version: "3.0.30",
    date: "2026-11-13",
    headline: "Easier to read in both themes: the dark theme's buttons, every placeholder and small print, the coloured tags, and links inside a sentence.",
    changes: [
      {
        kind: "fixed",
        title: "Primary buttons in the dark theme are lettered dark",
        detail:
          "In the dark theme, New transaction, Ask Abacus, Save and every other primary button had white letters on light teal, at 2.5:1, half of what text needs. They now have dark letters on the same teal, which reads at 7.6:1. The light theme is unchanged.",
        route: "/dashboard",
      },
      {
        kind: "fixed",
        title: "Placeholders and small print read on every surface",
        detail:
          "The placeholder in the search box at the top of every screen was at 1.8:1, and Find account in Banking, captions, description labels and the context line above each report were below 4.5:1. They are all a little darker in the light theme and a little lighter in the dark one, so they still look secondary but can be read.",
        route: "/banking",
      },
      {
        kind: "fixed",
        title: "Coloured tags have darker letters",
        detail:
          "Orange, gold, green, cyan and similar tags, such as Sample company, Never counted, High and Clean, were lettered too pale for their tint, as low as 2:1. Each now uses a deeper shade of its own colour, so a tag keeps its colour and reads at 4.5:1 or better, in both themes.",
        route: "/accounts",
      },
      {
        kind: "changed",
        title: "Links inside a sentence are underlined",
        detail:
          "A link in running text, such as the journal entry under a bill or Set the work policy, was told from the words around it by colour alone. It is now underlined. A link that stands on its own, a name in a table or the menu, is not.",
        route: "/bills",
      },
      {
        kind: "fixed",
        title: "Every picker and switch has a name, and small links are easier to press",
        detail:
          "A screen reader now hears what each control is for: the account picker on every Banking line, named after the line, the status and type filters on Fixed Assets and Recurring Transactions, the fiscal year on Accounting Periods, the account on each opening balance line, and each bank rule's on/off switch. Small links such as Change, Create rule and Count cash, and the closing checklist on Accounting Periods, are at least 24 pixels tall.",
        route: "/banking",
      },
    ],
  },
  {
    version: "3.0.29",
    date: "2026-11-13",
    headline: "The company settings, the New vendor form, Work policy and Purchasing save once, keep what you typed, and say why a save failed beside the Save button.",
    changes: [
      {
        kind: "changed",
        title: "Save stays in view on the settings forms",
        detail:
          "On Company settings, Work policy, Purchasing, Posting defaults, Approval policies and Opening balances, the row with Save now stays at the foot of the window while the form runs on below it, instead of sitting under the last field where a long form hid it off screen. Once you change something it says Unsaved changes, and leaving the page asks first. If a save is refused, the reason stays beside Save, with everything you typed still in the form, until you try again.",
        route: "/settings/company",
      },
      {
        kind: "fixed",
        title: "The company settings form saves once and asks before Cancel",
        detail:
          "Save is busy while the settings are being saved, so a second click no longer saves the same settings again as a second version. Cancel, a link or closing the tab asks before throwing changes away. The form is in sections, Company, Address and contact, Accounting, Inventory and Invoices, with one field to a row; only a city and its state, and a postal code and its country, share one. If the version history cannot be read, the card says so and offers Retry, instead of showing an empty list as if there were no versions. Version numbers line up on the right.",
        route: "/settings/company",
      },
      {
        kind: "fixed",
        title: "The New vendor form works like the customer one",
        detail:
          "Cancel, Escape or a link asks before a vendor you have started is thrown away, and a click beside the form no longer closes it. A refused save says why inside the form, and a missing name puts the cursor in Name. The phone field opens a number pad on a phone, and an email that is not an address is caught before saving. When no vendor matches the search, Clear filters brings the list back.",
        route: "/vendors",
      },
      {
        kind: "fixed",
        title: "Questions before importing, approving or reopening",
        detail:
          "Import into the company, Approve and execute, and bringing reconciliation history forward now open with Cancel selected, so pressing Enter does not run them. Reopening a period or a reconciliation, and the questions on Users and purchase orders that ask for a reason, open with the cursor in the Reason field.",
        route: "/settings/periods",
      },
    ],
  },
  {
    version: "3.0.28",
    date: "2026-11-13",
    headline: "The six guides used most open with a short narrated video of each step being done, captions on, with a mark where each step starts.",
    changes: [
      {
        kind: "added",
        title: "A video at the top of six guides",
        detail:
          "Invoice a customer and get paid, Give a customer an estimate, Record what you owe and pay it, Bring bank lines in, Match and code bank lines, and Reconcile an account to a statement each open with a video of a minute or so. Each step is done on screen: the customer picked, the line typed and the total changing, the menu opened, the report scrolled to its total, the next screen reached from the menu, with the view closing in on what is being done and the button to press ringed in orange. One voice reads it, with English captions you can turn off. Under the video each step is a button that plays from where it starts, and each step below has Play this step. The videos are recorded from the sample company, Meridian Consulting Group, and nothing in them is saved.",
        route: "/guide",
      },
    ],
  },
  {
    version: "3.0.27",
    date: "2026-11-12",
    headline: "Banking's thirty guide steps show a picture of their screen too, so every step in the guide now has one.",
    changes: [
      {
        kind: "added",
        title: "A picture for every Banking step",
        detail:
          "Bringing bank lines in, matching and coding them, cards and loans, reconciling by hand and from statement files, and checking reconciled accounts: each step shows the screen it happens on, with the button to press ringed in orange. The pictures come from the sample company, Meridian Consulting Group, which now holds made-up statements from First National Bank for January to March 2026, a term loan, and a bank feed from Plaid's test service, so the same screens can be opened there and tried.",
        route: "/guide",
      },
    ],
  },
  {
    version: "3.0.26",
    date: "2026-11-12",
    headline: "Rename an account where you see it, in either view of the Chart of Accounts; an account with postings keeps its type.",
    changes: [
      {
        kind: "added",
        title: "Rename an account in place",
        detail:
          "A pencil beside each account's name, in Balances as well as Setup, opens the name for editing: press Enter to save. An account with postings can be renamed too. Its code, its id and every balance stay as they are, and the balance sheet, profit and loss, the journal and exports show the new name at once. The audit log keeps the old name, the new one and who changed it.",
        route: "/accounts",
      },
      {
        kind: "changed",
        title: "An account with postings keeps its type and its code",
        detail:
          "Changing an account's type moves its whole balance to another line of the statements, so it is refused once anything has been posted to the account, and Edit account says so beside Account type. Its code stays too. An account nothing has been posted to can still change both. To move a balance, create the new account and post a journal entry.",
        route: "/accounts",
      },
    ],
  },
  {
    version: "3.0.25",
    date: "2026-11-12",
    headline: "A coded bank line can be moved to another account inside a reconciled month; the reconciliation stays as it was.",
    changes: [
      {
        kind: "changed",
        title: "Recode moves any line coded in Bank Transactions, in a reconciled month too",
        detail:
          "Recode used to move a line only out of Uncategorized, and a line in a reconciled month could not be moved to another account at all without reopening the month. Every line coded here to one account now offers Recode. It posts a second entry, the same day, that moves the amount from the account it was coded to onto the one you choose. The line, its date, its amount, its bank account and the reconciliation it is on stay exactly as they were, so the reconciliation still agrees and stays completed. The audit log keeps the account before and after. Undo recode puts it back; recoding it again moves it on, with only one recode standing.",
        route: "/banking",
      },
      {
        kind: "changed",
        title: "Change on a line of a reconciled month names Recode",
        detail:
          "Change voids a line's entry, so it is still refused for a line ticked on a completed reconciliation. It now says that the line's date, amount and bank account stay as reconciled, and that Recode is the way to move it to another account.",
        route: "/banking",
      },
    ],
  },
  {
    version: "3.0.24",
    date: "2026-11-12",
    headline: "Reconciling pairs by a window you set, leaves a line that fits two entries for you, and adds a missing line only to the account you choose.",
    changes: [
      {
        kind: "added",
        title: "Statement matching: set how many days apart a line and an entry may be",
        detail:
          "Banking › Rules has Statement matching. A statement line pairs with an entry in the books on the same bank account, for the same amount, dated within this many days, or with the same check number. It was always 5 days and still is until you change it. The reconciliation says the rule under its statement lines, and Match again, Add missing lines and reconciling from statement files all use it.",
        route: "/banking/rules",
      },
      {
        kind: "changed",
        title: "A statement line that fits more than one entry is left for you to choose",
        detail:
          "When a statement line fits two entries equally, such as the same deposit entered twice, it used to be paired with the first and ticked. It is now tagged Fits 2 entries with their numbers, and nothing is ticked for it until you tick the one the bank paid in the book lines; the other stays outstanding, where a duplicate shows itself. A line whose other candidate is only a weaker match, a day apart where this one is the same day, or without the check number this one has, is still paired as before.",
        route: "/banking/reconcile",
      },
      {
        kind: "changed",
        title: "A line the books do not have is added only to an account you confirm",
        detail:
          "The box for the lines the books are missing now has an account for each line: the one a card, related company, rule or past coding proposes, which you can change, or none when nothing places the line, so it is no longer sent to Uncategorized on its own. Add N to the books adds only the lines with an account, one entry each, and ticks them. Add anyway, for a held-back line, asks for its account too.",
        route: "/banking/reconcile",
      },
    ],
  },
  {
    version: "3.0.23",
    date: "2026-11-12",
    headline: "A bank line that is posted, matched or reconciled is not deleted; Delete names what to do instead.",
    changes: [
      {
        kind: "changed",
        title: "Delete removes only a line that was never posted, matched or reconciled",
        detail:
          "Delete on a line in Bank Transactions used to void the line's entry and remove the line after a warning. It now deletes only a line nothing in the books relies on, such as a duplicate import, and the whole line is kept in the audit log. For any other line, Delete says why it stays and offers the way out. A line coded here offers Void, which keeps the entry in the journal, marked Void, and puts the line back in For review, where it can then be deleted. A line matched to an entry posted elsewhere offers Unmatch. A line on a completed reconciliation opens that reconciliation, which an administrator can reopen.",
        route: "/banking",
      },
      {
        kind: "added",
        title: "Unmatch: take back a match to an entry posted elsewhere",
        detail:
          "An approved match to a journal entry, deposit or payment posted outside Bank Transactions can now be taken back from Delete, with a reason. The entry stays posted, the line goes back to For review, and the audit log keeps what was matched.",
        route: "/banking",
      },
      {
        kind: "added",
        title: "Delete bank lines is a permission of its own",
        detail:
          "Settings › Permissions has Delete bank lines under Banking. It is on for administrators and accountants, as before, and can be turned off for either role. It also covers Remove these N entries on Reconcile, which takes out the bank lines of entries coded from Bank Transactions.",
        route: "/settings/permissions",
      },
    ],
  },
  {
    version: "3.0.22",
    date: "2026-11-12",
    headline: "One statement goes into one bank account, and a bank account's name can be corrected.",
    changes: [
      {
        kind: "fixed",
        title: "A statement already imported into one bank account is not imported into another",
        detail:
          "A company with two bank accounts set up for the same real account could choose the same statement for each. Every line came in a second time, and coding them put the same money in the books twice. Import statement now reads the company's other bank accounts as well. Lines one of them already holds are skipped unless you tick them back, and a statement another account holds every line of is not imported at all; the dialog names the account that has it. Importing a statement into a reconciliation, and reconciling from statement files, refuse it the same way.",
        route: "/banking",
      },
      {
        kind: "added",
        title: "Edit account: correct a bank account's name or its number",
        detail:
          "Bank Transactions has Edit account beside Add account. Choose one account, then change its name or its account number. Its ledger account and its currency stay as they are, because lines are already posted to them. The old and the new name are both kept in the audit log.",
        route: "/banking",
      },
      {
        kind: "changed",
        title: "A second bank account with an account number already in use is not added",
        detail:
          "Adding a bank account whose number another bank account already has is refused, and the message names the account that has it. If it is the same account, correct its name with Edit account. If it is a different account, enter more digits of its number so the two can be told apart.",
        route: "/banking",
      },
    ],
  },
  {
    version: "3.0.21",
    date: "2026-11-12",
    headline: "The guide's steps show a picture of their screen, with the button to press ringed in orange.",
    changes: [
      {
        kind: "added",
        title: "A picture for every step",
        detail:
          "Each step now shows the part of its screen where the work happens, with the button, field or menu item it names ringed in orange: New invoice above the invoice list, Download PDF in an invoice's row menu, Close beside an open month. The pictures are shown at the size the screen draws them, so the words in them read as they do in OneBook; click one to enlarge it. They come from the sample company, never from a company's real books. Banking's guides get theirs next, once the sample company has bank accounts to show. A guide's card no longer says Pictures, since nearly every guide now has them.",
        route: "/guide",
      },
      {
        kind: "fixed",
        title: "Two more buttons named as the screens print them",
        detail:
          "Cancelling an invoice is Void invoice in the invoice's row menu, not Void, and a snapshot's button on Backups reads Restore; Restore as new company is the title of the page it opens.",
        route: "/guide",
      },
    ],
  },
  {
    version: "3.0.20",
    date: "2026-11-11",
    headline: "Ask AI is now Abacus, and every conversation is kept under your account to open again.",
    changes: [
      {
        kind: "added",
        title: "Past conversations: open one again, read it whole and carry on asking; search them or delete them",
        detail:
          "History, at the top of the Abacus panel, lists your last 20 conversations in the company that is open, grouped by day, with the screen each was asked on. Open one to read every question and answer, and ask on from where it ended; Abacus remembers what was said. Search by the first or the last question asked, or by the screen; delete one, or clear them all. They are kept under your account, not in the browser, so they follow you to another computer, and nobody else sees them.",
        route: "/dashboard",
      },
      {
        kind: "changed",
        title: "Answers show their steps in order, link the screen to open and name the guide they come from",
        detail:
          "Steps are numbered and joined down the side, and the name of a button reads as a key. A screen an answer mentions opens in one click. Under each answer, Ref. names the guide it came from and opens it. When the guides do not cover a question, the answer says so. Copy, and Helpful or Not right on the newest answer, sit beside it.",
        route: "/dashboard",
      },
      {
        kind: "changed",
        title: "Common questions by topic, and the screen you are asking about is shown in the box you type in",
        detail:
          "An empty panel asks what you need to do on the screen you are on, says what Abacus can answer and what it cannot see, and offers common questions for this screen and for each area of the guide, each tagged with the guide that answers it. The box you type in reads About and the screen's name, so you know which screen the answer is about.",
      },
    ],
  },
  {
    version: "3.0.18",
    date: "2026-11-11",
    headline: "The guide says each step in a line, and Banking has six short guides instead of one long one.",
    changes: [
      {
        kind: "changed",
        title: "Each step is one line, with the rest under Details",
        detail:
          "A step now reads as what you are doing and one line on what happens: “Send it to the ledger. Press Issue on the draft's row: it gets its number and posts.” The paragraph that used to follow every step is under Details, a click away, and the search and Ask AI still read all of it. The warnings before a guide's first step show their titles and open to the full text.",
        route: "/guide",
      },
      {
        kind: "changed",
        title: "Banking is six guides",
        detail:
          "The Banking guide had thirty steps on one page. It is now six guides: bringing bank lines in, matching and coding them, setting up cards, loans and related companies, reconciling to a statement, reconciling from statement files, and checking and correcting reconciled accounts. Help on Rules and on Reconcile history now opens the one guide that covers each, and the old guide's address lists the six.",
        route: "/guide",
      },
      {
        kind: "fixed",
        title: "The guide names the buttons the screens show",
        detail:
          "Six steps named a button that is not on its screen: Suggest matches is Approve in the Match column, Convert to bill is Create bill, Close period and Reopen period are Close and Reopen, Add all to the books reads Add all 3 to the books with the count, and Sales tax liability is the Liability tab. Reports are named as the Reports page names them, Accounts Receivable Aging rather than AR aging. Report and Ask AI are said to be on every screen rather than on Feedback triage, and the transactions import's Import button is on the import screen rather than on Bank Transactions. A test now checks every button the guide names against the screens.",
        route: "/guide",
      },
      {
        kind: "fixed",
        title: "Invoicing says where Issue is",
        detail:
          "A new invoice is saved as a draft, and Issue is on the draft's row in the list. The guide used to read as if the new invoice form issued it.",
        route: "/guide",
      },
      {
        kind: "fixed",
        title: "A guide opened at a step shows the whole step",
        detail:
          "Help that opens a guide part-way down, at the step that happens on your screen, left the top of that step under the bar across the top of the page. It now stops just below it.",
        route: "/guide",
      },
    ],
  },
  {
    version: "3.0.17",
    date: "2026-11-11",
    headline: "The guide is a page in the left menu, and every screen has a Help link.",
    changes: [
      {
        kind: "changed",
        title: "Guide moved to the left menu",
        detail:
          "The guide used to open as a drawer from the Guide button among the floating buttons at the bottom right, and it went out of sight whenever those buttons were hidden. It now has a page of its own: Guide, at the foot of the left menu, above Settings. It opens on the guides, grouped the way the menu groups the screens, with What's new and About OneBook as tabs beside them. While a release is unread, the menu entry says New; that clears once you have read What's new.",
        route: "/guide",
      },
      {
        kind: "added",
        title: "A Help link beside every page's title",
        detail:
          "Help opens the guide on what covers the screen you are on. When one guide covers it, that guide opens, at the step that happens there; when several do, they are listed first under “For the screen you were on”. It replaces the drawer's This screen tab.",
        route: "/guide",
      },
      {
        kind: "changed",
        title: "Each guide has a page of its own",
        detail:
          "Its steps are numbered, each with the button that does it, the screen it is on and a link to open that screen, and a list of the steps sits beside them to jump between. Screens are named the way the menu names them, “Starts on Bank Transactions” rather than “/banking”, and so are the screens in What's new.",
        route: "/guide",
      },
      {
        kind: "changed",
        title: "The floating buttons keep Report and Ask AI",
        detail: "Guide is no longer among them, so hiding them no longer hides the guide.",
      },
    ],
  },
  {
    version: "3.0.16",
    date: "2026-11-11",
    headline: "Lists with action buttons are as compact as the rest.",
    changes: [
      {
        kind: "changed",
        title: "Rows with action buttons are no taller than the others",
        detail:
          "On Invoices, Customers, Expenses, the Journal and every other list with buttons in its rows, a row stood 49px tall while a row on Vendors was 41px, because the buttons pushed it open. Those rows are now 41px too, so more of the list fits on the screen. The buttons are the same size as before and as easy to tap.",
        route: "/invoices",
      },
    ],
  },
  {
    version: "3.0.15",
    date: "2026-11-11",
    headline: "Restoring a backup works again, and backups hold every kind of record.",
    changes: [
      {
        kind: "fixed",
        title: "Restore as new company works again",
        detail:
          "Since October 24, every restore stopped with \"Clearing the restored tables would silently rewrite rows in tables the snapshot does not carry\", whichever company and snapshot was chosen. Two kinds of record added since then point at restored records in a way that made the restore refuse on sight. It now checks whether any row would actually change; in the new company there are none, so the restore goes ahead. It still refuses when one would.",
        route: "/settings/backups",
      },
      {
        kind: "fixed",
        title: "Backups hold every kind of record",
        detail:
          "Sixteen kinds of record were missing from every nightly backup and from Export company data: adjusting-entry marks, inventory write-downs, the statement lines of each reconciliation, bank rules and categories, posting defaults, banking preferences, the entries and invoices each import made, bank-feed lines skipped as already recorded, reasons for skipped document numbers, doubtful-account reserve rates, cash flow figures frozen at period close, financial analyses and the work queue. Nothing reported it, because the control totals read only the ledger, receivables and payables. Snapshots carry all of them from the first one after this update; that snapshot is Stored even where the books did not change, because it holds more.",
        route: "/settings/backups",
      },
      {
        kind: "changed",
        title: "A restore from an older snapshot says what it came back without",
        detail:
          "Restoring a snapshot taken before these kinds of record were backed up — or before some of them existed, like estimates and sales receipts — now lists them by name under the verdict, so an older copy cannot pass for a whole one. The copy also starts a fresh number series for any document type the snapshot predates, so it can still number an estimate; before, such a snapshot could not be restored at all.",
        route: "/settings/backups",
      },
      {
        kind: "fixed",
        title: "Backup dates show the day the snapshot was taken",
        detail:
          "Settings → Backups and the restore page showed each snapshot as the evening before — the November 10 snapshot as 11/09/2026 7:00 PM — and the restore verdict named that day too. They now show the date: 11/10/2026.",
        route: "/settings/backups",
      },
    ],
  },
  {
    version: "3.0.14",
    date: "2026-11-11",
    headline: "Aging reports and customer credit read every row, however many there are.",
    changes: [
      {
        kind: "fixed",
        title: "Aging reports no longer stop at 1,000 open items",
        detail:
          "Accounts Receivable Aging and Accounts Payable Aging asked the database for their open items in one request, and the database answers a single request with at most 1,000 rows without saying so. A company with more open invoices or bills than that would have seen some left out, and the report would have stopped reconciling to its control account. They now read every row, a page at a time. No company had more than 1,000, so no figure changes today. The By document view now lists invoices (or bills), then credits, then unapplied payments, each by number; before, each group came in whatever order the database had stored it, which changed whenever a document was updated.",
        route: "/reports/ar-aging",
      },
      {
        kind: "fixed",
        title: "Customer credit reads every customer, and a customer's page reads only theirs",
        detail:
          "Customers, New invoice and the Customer Credit report read every customer's credit status in one request, with the same 1,000-row limit; they now read it a page at a time, in name order as before. A customer's page now asks for that customer's credit status alone instead of everyone's.",
        route: "/customers",
      },
    ],
  },
  {
    version: "3.0.13",
    date: "2026-11-11",
    headline: "A statement of what a customer still owes, to print, save as PDF or email, from their page or from A/R Aging.",
    changes: [
      {
        kind: "added",
        title: "Open-item statement",
        detail:
          "Statement on a customer's page opens one sheet listing every invoice they have not paid in full, with its date, number, due date, how many days late it is, its amount and what is still outstanding. Under the list: the totals for Current, 1–30, 31–60, 61–90 and Over 90 days, Total due, and How to pay from Settings. A payment not yet applied to an invoice and a credit memo not yet used are listed as negative amounts and come off Total due, so the statement totals what the customer's row on A/R Aging does. Choose another As of date at the top; the footnote says what that date changes.",
        route: "/customers",
      },
      {
        kind: "added",
        title: "Print, Download PDF and Email",
        detail:
          "Print prints the sheet alone. Download PDF saves it as statement-<customer>-<date>.pdf. Email opens your mail program with the customer's address, the subject \"Statement from <company> as of <date>\" and a short summary of up to 15 lines and the total; attach the PDF before sending, as OneBook sends no mail itself.",
        route: "/customers",
      },
      {
        kind: "added",
        title: "Statement from A/R Aging",
        detail:
          "On Accounts Receivable Aging, each customer has a Statement link beside their name in the By customer view and under their name in the Summary grid. It opens the statement as of the date the report was run.",
        route: "/reports/ar-aging",
      },
      {
        kind: "changed",
        title: "Customer Statement opens on the customer",
        detail:
          "The activity statement under Reports can now be opened for one customer from a link, and the open-item statement links to it as Activity statement.",
        route: "/reports/customer-statement",
      },
    ],
  },
  {
    version: "3.0.12",
    date: "2026-11-10",
    headline: "Each customer has a page of their own: what they owe, what is late, and Receive payment one click away.",
    changes: [
      {
        kind: "added",
        title: "A page for each customer",
        detail:
          "Click a customer's name to open their page. At the top: their status and credit tags, email and phone, and five figures — Owed now, Overdue (with how late the oldest invoice is), Available credit, Terms and DSO — beside Receive payment and New invoice. Below, four tabs: Open invoices (overdue first, with what has been paid on each), Transactions (every invoice, payment, credit memo and sales receipt for a date range, the last 12 months to start), Contact & credit (with Edit), and Activity (who changed what on the customer, for those allowed to read the audit log).",
        route: "/customers",
      },
      {
        kind: "changed",
        title: "Customers list",
        detail:
          "Each customer's name opens their page. Rows are one line each, with the email and city now on the customer's page, and a new Overdue column. The list opens with the customers who owe overdue money first, largest first.",
        route: "/customers",
      },
      {
        kind: "changed",
        title: "Receive payment and New invoice start with the customer chosen",
        detail:
          "From a customer's page, Receive payment opens with that customer and their open invoices loaded, and New invoice opens with the customer, their due date and their state's sales tax already filled in.",
        route: "/invoices",
      },
      {
        kind: "changed",
        title: "An invoice's customer links to their page",
        detail: "In an invoice's dialog, the customer's name opens the customer's page.",
        route: "/invoices",
      },
    ],
  },
  {
    version: "3.0.11",
    date: "2026-11-10",
    headline: "Invoices opens with what is overdue, shows when each is due, and an invoice's dialog shows the whole invoice.",
    changes: [
      {
        kind: "changed",
        title: "Overdue invoices come first",
        detail:
          "Invoices used to open newest number first, so the invoice longest past due was at the bottom. It now opens with overdue invoices (the oldest due date first), then those due within a week, then drafts waiting to be issued, then the rest, newest first. Clicking a column heading still sorts by that column.",
        route: "/invoices",
      },
      {
        kind: "changed",
        title: "A Due column, and a status that says how late",
        detail:
          "The list has a Due column with each invoice's due date. An overdue invoice's status reads \"200 days late\" and one due within a week reads \"Due in 5 days\" or \"Due today\"; others show their own status. Each row is now one line: the journal entry, who raised the invoice and what has been paid are in the invoice's dialog.",
        route: "/invoices",
      },
      {
        kind: "changed",
        title: "Status tabs with counts",
        detail:
          "The status filter is now a row of tabs that show how many invoices each holds: All, Overdue, Draft, Issued, Partially paid, Paid and Void.",
        route: "/invoices",
      },
      {
        kind: "changed",
        title: "An invoice's dialog shows the whole invoice",
        detail:
          "View lines now opens with the customer, status, issue and due dates, journal entry and balance due, then the lines with Subtotal, Tax and Total under them, then payments, with the change history last. Download PDF, Issue (for a draft) and Void invoice are at the foot of the dialog; when payments or credits are applied, it says why the invoice cannot be voided.",
        route: "/invoices",
      },
    ],
  },
  {
    version: "3.0.10",
    date: "2026-11-10",
    headline: "Invoice and estimate lines are a table with a heading on every column, and the sales forms say what to fix.",
    changes: [
      {
        kind: "changed",
        title: "Line items are a table, with an amount on each line",
        detail:
          "In New invoice and in an estimate, each line is now one row under the headings Item, Description, Qty, Unit price, Amount, Income account and Tax, instead of unlabelled boxes broken over two rows. Amount shows quantity times unit price for the line as you type. The forms are wider to fit the table, and in a narrow window it scrolls sideways.",
        route: "/invoices",
      },
      {
        kind: "fixed",
        title: "Saving a form with something missing takes you to it",
        detail:
          "Required fields are marked with *. Save with one missing or wrong and the cursor moves to the first such field, with errors that say what to do (Enter a unit price, Choose an income account) instead of one word (Price, Account). A save the server refuses keeps its reason in the form instead of a message that vanished after a few seconds.",
        route: "/invoices",
      },
      {
        kind: "changed",
        title: "Empty lists offer the next step, and saved records are named",
        detail:
          "Invoices and Customers with nothing yet show a New invoice or New customer button in the empty table; when filters hide everything they show Clear filters. Saving now says \"Draft invoice for BlueRidge Foods created\" or \"BlueRidge Foods updated\" instead of a message that names nothing.",
        route: "/customers",
      },
      {
        kind: "changed",
        title: "Customer email and phone",
        detail:
          "A customer's email in the list opens your mail program. The Email and Phone fields are email and phone fields, so a browser can fill them in and a phone shows the right keyboard.",
        route: "/customers",
      },
      {
        kind: "changed",
        title: "Grey text under titles is darker and easier to read",
        detail:
          "The description under every page title, form help text and other secondary text used Ant Design's own pale grey, which was below the contrast needed for comfortable reading. It now uses OneBook's secondary text colour, in light and dark mode.",
      },
    ],
  },
  {
    version: "3.0.9",
    date: "2026-11-10",
    headline: "Every question before something that cannot be undone now starts on Cancel, and bills void as carefully as invoices.",
    changes: [
      {
        kind: "fixed",
        title: "Questions before something that cannot be undone start on Cancel",
        detail:
          "Questions such as Reverse JE-000123?, Void this expense?, Turn off two-step sign-in?, Reject a request, Delete this rule? and Close a period opened with their red button selected, so pressing Enter went ahead. Every one now opens with Cancel selected, and the red button has to be chosen. Void questions that used to have a button labelled OK now say Void, and archiving an analysis says Archive.",
        route: "/journal",
      },
      {
        kind: "changed",
        title: "Void bill says why it is unavailable once money is applied",
        detail:
          "A bill with a payment, a vendor credit or a write-off applied cannot be voided. The menu used to offer Void anyway and refuse only after you had confirmed. It now shows Void bill greyed out with the reason underneath.",
        route: "/bills",
      },
      {
        kind: "fixed",
        title: "Voiding a bill names it and says what happens",
        detail:
          "The question before voiding a bill said \"Void this bill?\" whichever bill it was, and warned a draft that its journal entry would be reversed. It now names the bill and the journal entry it reverses, and says the vendor is no longer owed it. For a draft it names the vendor and says the ledger does not change.",
        route: "/bills",
      },
      {
        kind: "fixed",
        title: "A half-written estimate is not thrown away by Escape or a stray click",
        detail:
          "Like New invoice in v3.0.8, the estimate form now asks before discarding what was typed when you press Escape, click the close button or click Cancel, and a click beside the form no longer closes it.",
        route: "/estimates",
      },
    ],
  },
  {
    version: "3.0.8",
    date: "2026-11-10",
    headline: "Invoices and customers no longer lose what you typed, and voiding asks more carefully.",
    changes: [
      {
        kind: "fixed",
        title: "A half-written invoice or customer is not thrown away by Escape or a stray click",
        detail:
          "Pressing Escape, clicking the close button or Cancel in New invoice, or in a customer's form, used to close it at once and lose what had been typed. Once something has been entered, the form now asks \"Discard this invoice?\" first, with Keep editing selected, and a click beside the form no longer closes it. Closing or reloading the browser tab asks too.",
        route: "/invoices",
      },
      {
        kind: "fixed",
        title: "Change history shows amounts as money",
        detail:
          "An invoice's or a payment's change history showed amounts as stored, in cents: a payment against a $26,800.00 invoice read \"Balance due: 2680000 → 1000000\". It now reads \"Balance due: $26,800.00 → $10,000.00\", in the document's own currency, in the one-line summary and in the field-by-field detail. The audit log in Settings shows its summary the same way and still shows the stored snapshots underneath.",
        route: "/invoices",
      },
      {
        kind: "fixed",
        title: "Void asks with Cancel selected",
        detail:
          "The question before voiding an invoice opened with Void selected, so pressing Enter voided it. Cancel is now selected, and Void has to be chosen.",
        route: "/invoices",
      },
      {
        kind: "changed",
        title: "Void invoice says why it is unavailable once money is applied",
        detail:
          "An invoice with a payment, a credit or a write-off applied cannot be voided. The menu used to offer Void on a partly paid invoice and refuse only after you had confirmed. It now shows Void invoice greyed out with the reason underneath: Payments or credits are applied to it, so it cannot be voided.",
        route: "/invoices",
      },
      {
        kind: "fixed",
        title: "Voiding a draft says the ledger does not change",
        detail:
          "Voiding a draft invoice used to warn that it \"reverses its journal entry\", but a draft has posted nothing. The question now names the draft by its customer and says the ledger does not change. An issued invoice's question names the journal entry it reverses.",
        route: "/invoices",
      },
    ],
  },
  {
    version: "3.0.7",
    date: "2026-11-04",
    headline: "A scanned statement's offer to read it has room.",
    changes: [
      {
        kind: "fixed",
        title: "Read with OCR can be read in From statement files",
        detail:
          "A scanned PDF or a photo added in From statement files showed its offer squeezed into the narrow Read column, one letter to a line, and made the row hundreds of pixels tall. The offer now sits in its own full-width line under the file, with the file name, period and balances staying at the top of the row, on a desktop and on a phone.",
        route: "/banking/reconcile/from-files",
      },
    ],
  },
  {
    version: "3.0.6",
    date: "2026-11-04",
    headline: "A photo of a statement is called a photo.",
    changes: [
      {
        kind: "fixed",
        title: "A statement photo is no longer called a PDF",
        detail:
          "When a JPG or PNG photo of a statement is chosen, Import statement and From statement files now say \"This is a photo of a statement\" instead of \"This PDF is a scanned image\", and once it is read its summary says (photo), not (PDF).",
        route: "/banking",
      },
    ],
  },
  {
    version: "3.0.5",
    date: "2026-11-04",
    headline: "Statements dated like “Oct 03”, photos of a statement, and scans in From statement files are now read.",
    changes: [
      {
        kind: "fixed",
        title: "Statement dates written with the month's name are read",
        detail:
          "A statement that prints its dates as Oct 03 or October 3, with no year on the line, used to come in with no lines at all; the year is now taken from the statement period, as it is for 10/03. A column headed Date paid, Posted, Posting date or Transaction date is read as the date column, so a Checks paid table is no longer skipped, and a description that starts like a date (MAR 15 PAYMENT) stays a description.",
        route: "/banking",
      },
      {
        kind: "added",
        title: "A photo of a statement can be read with OCR",
        detail:
          "Import statement takes a JPG or PNG photo of a statement and offers Read with OCR, as it does for a scanned PDF. The photo is kept as the statement file; it can be downloaded but is not shown on screen.",
        route: "/banking",
      },
      {
        kind: "added",
        title: "Reconcile › From statement files reads scans and photos",
        detail:
          "A scanned PDF or a photo in a run of statement files offers Read with OCR on its own row. Once read, it joins the run like any other statement and is checked the same way.",
        route: "/banking/reconcile/from-files",
      },
    ],
  },
  {
    version: "3.0.4",
    date: "2026-11-04",
    headline: "The scheduled jobs refuse a wrong key cleanly.",
    changes: [
      {
        kind: "fixed",
        title: "A wrong key for a scheduled job is refused, not an error",
        detail:
          "The nightly backups, recurring entries, bank feed sync and company setup run on a schedule and check a key before they start. A wrong key with an accented character in it used to stop the check itself with a server error; it is now simply refused, like any other wrong key. All four, and the OCR server's route, check their key in one place.",
      },
    ],
  },
  {
    version: "3.0.3",
    date: "2026-11-03",
    headline: "A scanned bank statement can be read by the company's own OCR server and imported like any PDF.",
    changes: [
      {
        kind: "added",
        title: "Import statement reads a scanned PDF with OCR",
        detail:
          "A statement PDF that is only an image used to be refused. Import statement now offers Read with OCR: the file is kept, sent to the company's own OCR server (never to an outside service), read page by page, and its lines come back to the same review and the same check that the opening balance plus the lines comes to the closing balance. A line whose running balance does not follow from the one before is named, so a misread figure is easy to find.",
        route: "/banking",
      },
    ],
  },
  {
    version: "3.0.2",
    date: "2026-11-03",
    headline: "Version numbers read v3.0, v3.0.1, v3.0.2 from here on.",
    changes: [
      {
        kind: "changed",
        title: "Versions are numbered v3.0, v3.0.1, v3.0.2",
        detail:
          "What's new and the guide show each version with a v. The releases first numbered 3.00 and 3.01 are v3.0 and v3.0.1, and the next ones follow on as v3.0.2, v3.0.3, with v3.1 for a larger step. Earlier releases keep their numbers, such as v2.98. Searching What's new finds a release by either form, v3.0.1 or 3.01, and what you had already read stays read.",
      },
    ],
  },
  {
    version: "3.0.1",
    date: "2026-11-03",
    headline: "Posting defaults: new documents start on the company's own accounts, and a bill or expense on the vendor's.",
    changes: [
      {
        kind: "added",
        title: "Settings › Company keeps four posting defaults",
        detail:
          "Posting defaults, under the company's details, holds where money in lands, where money out comes from, a default income account and a default expense account. Each list offers only accounts of the right kind, and changing a default never changes a document already saved: each keeps the accounts it was posted to.",
        route: "/settings/company",
      },
      {
        kind: "changed",
        title: "Receive payment, sales receipts, Pay Bills and expenses start on the company's accounts",
        detail:
          "Receive payment and a new sales receipt start on Money in lands here; Pay Bills and a new expense on Money out comes from. A sales receipt with no default set still starts on the first bank account, as before. The account is shown and can be changed before saving.",
        route: "/payments",
      },
      {
        kind: "changed",
        title: "Bill and expense lines start on the vendor's expense account",
        detail:
          "Choosing a vendor fills its default expense account, the one kept on the vendor, into the lines that have none or still hold one the form filled in; a line whose account you chose keeps it. With no vendor default, lines start on the company's default expense account.",
        route: "/bills",
      },
      {
        kind: "changed",
        title: "Invoice, estimate and sales receipt lines without an item start on the default income account",
        detail: "Picking an item still fills that item's own income account, as before.",
        route: "/invoices",
      },
      {
        kind: "fixed",
        title: "Settings › Company shows what was just saved",
        detail:
          "After Save new version, the current settings and the setup checklist went on showing what was there before until the page was opened again. They are now read again as soon as the save is done, so a step of the checklist ticks off at once.",
        route: "/settings/company",
      },
    ],
  },
  {
    version: "3.0",
    date: "2026-11-03",
    headline: "Company settings say what a company still needs to be set up, and the company list shows how far each one is.",
    changes: [
      {
        kind: "added",
        title: "Setting up this company: a checklist read from the books",
        detail:
          "Settings › Company opens with four steps: the company's details, its opening balances, its bank and card accounts, and the people who work in it. Each is read from the books, so it ticks itself off when the work is saved, and each says what is missing and opens the screen to do it. Settings written only when the company was created do not count as saved. When the books start with entries but none from Opening Balances, the step asks for a check rather than a fix, because a business that began with nothing needs none.",
        route: "/settings/company",
      },
      {
        kind: "added",
        title: "The company list shows each company's books",
        detail:
          "Settings › Companies shows, for every company you can open, how many steps of its setup are done and how many posted entries, issued invoices, bills and active accounts it holds. A company you cannot open shows dashes; its books are not read.",
        route: "/settings/companies",
      },
      {
        kind: "added",
        title: "The guide walks through setting up a new company",
        detail:
          "Under Data & setup, Set up a new company goes from New company to the details, the opening balances, the bank accounts and the people, each with the button that does it.",
        route: "/settings/companies",
      },
    ],
  },
  {
    version: "2.99",
    date: "2026-11-03",
    headline: "Invoices, estimates and sales receipts print the company's phone and email, and cash basis says it is not implemented.",
    changes: [
      {
        kind: "added",
        title: "Company settings keep a phone and an email, printed on every invoice, estimate and sales receipt",
        detail:
          "Settings › Company has Phone and Email under the address. Both are printed at the top of the PDF, under the company's address, so a customer can answer the document. Leave them empty and nothing is printed. Each save is a new version, as before.",
        route: "/settings/company",
      },
      {
        kind: "added",
        title: "Company settings show the address",
        detail:
          "The current settings now show the address the documents print, with the phone and email beside it. It was already saved; it was only shown while editing.",
        route: "/settings/company",
      },
      {
        kind: "changed",
        title: "Cash basis can no longer be chosen",
        detail:
          "Every report is prepared on the accrual basis, and says so. The settings offered Cash too and saved it, so a company could be told one basis by its settings and the dashboard and another by every figure. Cash now reads Cash (not implemented), as the inventory methods that are not implemented already do, and cannot be picked or saved. No company had chosen it, so no setting and no figure changes.",
        route: "/settings/company",
      },
    ],
  },
  {
    version: "2.98",
    date: "2026-11-02",
    headline: "The dashboard flags missed recurring entries and overspent budgets, and the chart of accounts exports.",
    changes: [
      {
        kind: "added",
        title: "Needs attention lists recurring entries that were due and not posted",
        detail:
          "A recurring entry whose date has passed without the nightly run posting it now appears on the dashboard, with the day it was due. Open it to see the schedule, which says why when a run failed.",
        route: "/dashboard",
      },
      {
        kind: "added",
        title: "Needs attention lists accounts over budget",
        detail:
          "An expense or cost of goods sold account that has spent more this fiscal year than its budget allows to the end of this month appears on the dashboard with what was spent and what was budgeted, biggest overrun first. Companies with no budget see nothing new.",
        route: "/dashboard",
      },
      {
        kind: "added",
        title: "Check number clashes include manual journal entries",
        detail:
          "A check number written as the reference of a manual journal entry on a bank or credit card account is now compared with customer and bill payments. Each row says whether the number came from a payment, a bill payment or a journal entry.",
        route: "/reports/exceptions",
      },
      {
        kind: "added",
        title: "Export chart downloads the chart of accounts as a CSV",
        detail:
          "Chart of Accounts has an Export chart button. The file holds the active accounts in the columns Settings › Import reads, with subaccounts written Parent: Child, so another company's books can start from the same chart. Balances are left out.",
        route: "/accounts",
      },
      {
        kind: "added",
        title: "Purchases & Inventory runs a single year from the table",
        detail:
          "Choose a year in the Year column to run the report over that year alone, ready to export as its own CSV.",
        route: "/reports/purchases-inventory",
      },
      {
        kind: "fixed",
        title: "Sales Tax Liability shows a dash for the rate when a period has only refunds",
        detail:
          "A period whose taxable sales are zero or less no longer shows a percentage worked out from refunds; the rate column shows a dash, as the tax return does.",
        route: "/reports/sales-tax-liability",
      },
      {
        kind: "changed",
        title: "Every change to the code proves a backup reads back whole",
        detail:
          "Each change is now checked by exporting a sample company and reading the file back through the same steps a restore takes: every value comes back as written, including negatives, commas, quotes and line breaks, and the books add up to the same totals. Nothing changes on the Backups screen.",
        route: "/settings/backups",
      },
    ],
  },
  {
    version: "2.97",
    date: "2026-10-31",
    headline: "Bank Transactions downloads about a sixth less.",
    changes: [
      {
        kind: "changed",
        title: "Bank Transactions opens with about 130 KB less to download",
        detail:
          "The screen was carrying a copy of a server-side hashing library it never used, about 130 KB compressed. It is gone, so the page's code is roughly 630 KB instead of 760 KB, and the browser no longer reports a blocked script check on this screen. Nothing on the screen changes.",
        route: "/banking",
      },
    ],
  },
  {
    version: "2.96",
    date: "2026-10-31",
    headline: "Add existing account finds only colleagues, and the bank feed key can be changed.",
    changes: [
      {
        kind: "changed",
        title: "Add existing account finds only people you already work with",
        detail:
          "It finds someone who signs in for another company you also work in, or who is already on this company's list. For any other address it gives the same answer whether or not the address has a OneBook sign-in, so it can no longer be used to find out who uses OneBook. Someone who works only in companies you do not can be added by an administrator who works in both.",
        route: "/settings/users",
      },
      {
        kind: "changed",
        title: "The key that protects bank feed connections can be replaced",
        detail:
          "Each connected bank's sign-in is stored sealed with a key that can now be changed without connecting the banks again, and a sealed sign-in opens only for its own connection. Nothing changes on the Banking screen.",
      },
    ],
  },
  {
    version: "2.95",
    date: "2026-10-31",
    headline: "Audit history follows its permission, refusals read in plain words, and pages run only their own scripts.",
    changes: [
      {
        kind: "changed",
        title: "Read the audit log decides who sees audit history, everywhere",
        detail:
          "Switching Read the audit log off for a role used to hide the Change Log and the history panels while the history itself stayed readable. It is now withheld as well. Accountants and viewers hold the permission as before; the Sales role, which never held it, no longer sees any audit history.",
        route: "/settings/permissions",
      },
      {
        kind: "fixed",
        title: "A refused save says what went wrong in a sentence",
        detail:
          "When the books turn something down for a reason of their own, such as a duplicate, a value that is not allowed or a record that is still in use, the message now says so plainly instead of quoting the database's rule and table names.",
      },
      {
        kind: "changed",
        title: "Every page runs only the scripts it was sent with",
        detail:
          "Each page now tells the browser exactly which scripts may run on it, so text that looks like a script, in a memo or a name, can never run. Connecting a bank with Plaid, reading PDF statements and the feedback screenshot work as before.",
      },
    ],
  },
  {
    version: "2.94",
    date: "2026-10-31",
    headline: "Tighter rules from a security review, and exports that a spreadsheet cannot run.",
    changes: [
      {
        kind: "fixed",
        title: "A name that looks like a formula stays text in a CSV export",
        detail:
          "A payee, customer or memo that begins with =, +, - or @ is written with an apostrophe in front when a report is saved as CSV or copied, so Excel and Google Sheets show it instead of running it. Amounts are unchanged: a negative amount is still a number.",
        route: "/reports",
      },
      {
        kind: "changed",
        title: "Manage users and Manage permissions are for admins only",
        detail:
          "Either permission lets its holder hand out every other one, so the matrix no longer offers them to accountants, sales or viewers. Every company had them on admins alone already, so nobody loses anything they were using.",
        route: "/settings/permissions",
      },
      {
        kind: "changed",
        title: "The assistant answers up to 60 questions an hour for each person",
        detail:
          "Each question is paid for, so they are now counted. Past 60 in an hour the assistant says so and answers again a little later; column matching on the import screen falls back to matching by name. A question that has not been answered after 45 seconds stops with a message instead of waiting.",
        route: "/settings/import",
      },
      {
        kind: "fixed",
        title: "Feedback is filed only by people who belong to the company",
        detail:
          "A report and its files can be added only in a company you belong to, with one screenshot and up to five attachments, as the feedback dialog has always allowed.",
        route: "/settings/feedback",
      },
      {
        kind: "fixed",
        title: "Keeping a statement file asks for Manage supporting documents from the start",
        detail:
          "The upload used to begin for anyone who could import and fail only at the end. It now says at once that keeping the file needs Manage supporting documents; the import itself is unchanged.",
        route: "/banking",
      },
      {
        kind: "fixed",
        title: "Two-step entries in the Change Log record only what happened",
        detail:
          "Turning off or resetting two-step sign-in is logged only once the second step is really gone. Work-hub tidy-up of finished items now happens when an admin or accountant opens a hub.",
        route: "/settings/audit",
      },
      {
        kind: "changed",
        title: "Next.js and other libraries updated with their security fixes",
      },
    ],
  },
  {
    version: "2.93",
    date: "2026-10-31",
    headline: "The Journal reads one page at a time, and every entry can be paged to.",
    changes: [
      {
        kind: "fixed",
        title: "The Journal opens quickly however many entries a company has",
        detail:
          "The Journal read the newest 1,000 entries, with every line, each time it opened, to show 20 of them: for the largest company it still took 2.5 seconds after 2.92. It now reads only the page on screen, with its lines, so opening an entry is as quick as before. Changing the dates, the page or the page size reads that page.",
        route: "/journal",
      },
      {
        kind: "changed",
        title: "No more \"showing the 1,000 most recent\"",
        detail:
          "An entry older than the thousandth could only be reached by narrowing the dates, which the Journal warned about. Every entry is now a page away, so the warning is gone, and the count beside the dates is every entry that matches them.",
        route: "/journal",
      },
    ],
  },
  {
    version: "2.92",
    date: "2026-10-31",
    headline: "Journal, Pay Bills, credit memos, vendor credits and reconciling open with their lists already there.",
    changes: [
      {
        kind: "fixed",
        title: "Seven screens no longer wait to start reading",
        detail:
          "Journal, Pay Bills' pay run, Credit Memos, Vendor Credits, Reconcile history, the Classify accounts button on Chart of Accounts, and the registers of statement imports and feed syncs under Bank Transactions used to ask for their list only once the page had loaded in the browser, one request after another. The page now reads them itself, so they arrive with it. On 31 October these screens took 1.3 to 2.5 seconds to settle, the Journal the longest on the largest company.",
        route: "/journal",
      },
      {
        kind: "fixed",
        title: "Reconciling a statement answers each tick sooner",
        detail:
          "The reconciliation screen read its lines, its figures and its statement as three requests that ran one after another, when it opened and again after every tick, match or adjustment. They are one request now, and on opening they come with the page.",
        route: "/banking/reconcile",
      },
    ],
  },
  {
    version: "2.91",
    date: "2026-10-30",
    headline: "Backups, Bank Transactions and Reconcile stop waiting, and the last 37 lists keep to the screen.",
    changes: [
      {
        kind: "fixed",
        title: "A nightly backup takes seconds, not most of a minute",
        detail:
          "A snapshot read the company's 79 tables one after another, each a round trip to the database on another continent, so even a company with almost no data took 35 seconds. It now reads six at a time, and the control totals together: measured on the same books, 20.6 seconds became 4.3 for the sample company and 35.9 became 8.8 for the largest. The snapshot itself is unchanged, byte for byte, so unchanged books are still skipped. One run now covers every company; the two later runs stay as a safety net.",
        route: "/settings/backups",
      },
      {
        kind: "fixed",
        title: "Bank Transactions opens with its lines",
        detail:
          "The lines were read only once the page had loaded in the browser, so the table sat under a spinner for two to nine seconds. The page now reads the account it opens on itself, and the lines arrive with it; the coding and loan suggestions follow a moment later, as before. Choosing another account reads that account, as before.",
        route: "/banking",
      },
      {
        kind: "fixed",
        title: "Reconcile shows the chosen account's reconciliations sooner",
        detail:
          "After choosing an account, its reconciliations waited behind the statement alerts, which read the whole ledger, then behind the standing card: 1.7 to 2.9 seconds on 30 October, longer on a busy day. The list and the card are now one request, sent first, and the account the page opens on arrives with the page. The alerts still appear above them when their check is done.",
        route: "/banking/reconcile",
      },
      {
        kind: "changed",
        title: "The remaining 37 lists fit the screen like the rest",
        detail:
          "The lists still drawn the old way (credit memos, vendor credits, a payment's details, receiving and billing a purchase order, sales tax, the 1099, GL posting, journal, inventory review, number sequence and saved reports, aging, audit, companies, periods, permissions, imports and more) now work like every other list: columns sized to what they hold, the longest text taking what is left and wrapping rather than being cut off, no sideways scrolling at 1280 pixels, dense rows, and on a phone the list scrolls inside its own frame. Every list in OneBook is now drawn one way.",
      },
      {
        kind: "changed",
        title: "Four lists put their smaller facts under the name",
        detail:
          "Where a list had more columns than the screen has room for, the facts nobody scans down a column for now sit in a grey line under the name, so nothing is cut off or pushed off the side. Payments & settlements on an invoice or a bill: the type, number, how it was paid and the reference are one Settlement column. 1099 Review: the reporting name and classification are under the vendor. Inventory Review: the assessment is under the item, and Write down is under the status. A/R and A/P Aging by customer or vendor: what each owes overdue, and the oldest due date, are under the name; the Overdue column is gone, and the overdue total is under Total at the foot.",
        route: "/reports/ar-aging",
      },
    ],
  },
  {
    version: "2.90",
    date: "2026-10-30",
    headline: "A missed backup no longer goes unnoticed: the Dashboard says so, and the night's last run reports it.",
    changes: [
      {
        kind: "added",
        title: "Backup overdue on the Dashboard",
        detail:
          "When a company's latest snapshot is older than it should be (each night's backups are over by 12:30 UTC), Needs attention on the Dashboard opens with Backup overdue: the date of the last snapshot, the date one was due, how many nights are missing, and a link to Settings → Backups. It shows to whoever may see the backups (Export company data); for anyone else it says nothing, rather than guessing.",
        route: "/dashboard",
      },
      {
        kind: "fixed",
        title: "The night's last backup run reports what is still undone",
        detail:
          "On 29 October two companies went without a snapshot while the run reported success. The night's last run now checks that every company has one dated that day; when one does not, it names the company in the log and ends with an error, so the cron log shows it.",
        route: "/settings/backups",
      },
    ],
  },
  {
    version: "2.89",
    date: "2026-10-30",
    headline: "Every company is backed up every night.",
    changes: [
      {
        kind: "fixed",
        title: "Nightly backups reach every company",
        detail:
          "2.74 meant to back up every company each night, but one nightly run has five minutes, and a company takes 35 to 75 seconds to snapshot: on 29 October the run reached five of seven, and two waited until the next night. The night now has three runs, ten minutes apart, and each later run takes only the companies not yet backed up that day, so all of them are covered with room to spare. Settings → Backups lists one snapshot, or Skipped, per company per day.",
        route: "/settings/backups",
      },
    ],
  },
  {
    version: "2.88",
    date: "2026-10-30",
    headline: "The Dashboard opens with what needs you: lines to code, reconciliations, holding accounts and future dates.",
    changes: [
      {
        kind: "added",
        title: "Needs attention on the Dashboard",
        detail:
          "Under the Dashboard's filters, Needs attention counts what is waiting and links straight to it: bank lines waiting to be coded, bank accounts with a balance that were never reconciled, reconciliations that no longer agree with the books since they were signed off, money still in Uncategorized or another holding account, and entries dated in the future. The verdicts are the Exception report's own, so the two never disagree. When everything is clear it says so; a check that could not run is named, never counted as clear. It loads after the rest of the Dashboard, so the figures above it do not wait for it.",
        route: "/dashboard",
      },
    ],
  },
  {
    version: "2.87",
    date: "2026-10-30",
    headline: "Customer statements say how to pay, and Reconcile from files no longer guesses which way round a file's dates go.",
    changes: [
      {
        kind: "added",
        title: "How to pay on a customer statement",
        detail:
          "The How to pay words from Settings → Company now print under a customer statement that closes with something owed, on screen, when printed and in its PDF, as they do on an invoice. A statement that owes nothing, and every vendor statement, leaves them out. The statement's PDF and spreadsheet also name each line as the screen does, such as Write-off.",
        route: "/reports/customer-statement",
      },
      {
        kind: "fixed",
        title: "Dates that read two ways in Reconcile from files",
        detail:
          "When every date in a bank's CSV could be read either way round, such as 03/04/2026, Reconcile from files read it month first without a word, as Import statement did before 2.79. The file now waits with the reason and both readings, until it has been imported once on Banking, where you choose and the choice is remembered for the account. A file with any day over 12 reads as before.",
        route: "/banking/reconcile/from-files",
      },
    ],
  },
  {
    version: "2.86",
    date: "2026-10-30",
    headline: "Invoices print their terms, and how to pay them.",
    changes: [
      {
        kind: "added",
        title: "How to pay, at the foot of every invoice",
        detail:
          "Settings → Company has a How to pay box for the words your customers need to pay you, such as the bank details for a transfer or who checks are made out to. Every invoice PDF prints them under the totals and the memo, until the invoice is paid or voided. Each saved version of the settings keeps its own wording.",
        route: "/settings/company",
      },
      {
        kind: "added",
        title: "Terms on the invoice",
        detail:
          "Beside the issue and due dates, an invoice PDF now says its terms: Net 30 when it is due 30 days after it was issued, Due on receipt when it is due the day it is issued or has no due date.",
        route: "/invoices",
      },
    ],
  },
  {
    version: "2.85",
    date: "2026-10-30",
    headline: "Fixed assets can be depreciated on a declining balance, and the close log keeps its reasons on the page.",
    changes: [
      {
        kind: "added",
        title: "Declining balance depreciation",
        detail:
          "Fixed Assets offers Declining balance (200%) beside Straight-line. Each month it charges twice the straight-line rate on what is left of the cost, so an asset costs more in its first years, then switches to straight-line once that charges more, so it reaches its salvage value at the end of its useful life. Choosing it shows the first month's charge, the first year's, and when the last charge falls. The asset import takes declining_balance as a method too. Assets already registered keep their schedules.",
        route: "/fixed-assets",
      },
      {
        kind: "fixed",
        title: "The reason stays on the Month-End Close Log",
        detail:
          "2.84 gave the checklist kept with a close a column of its own, which pushed Reason or note off the right of the page. The checklist now reads under the reason, as Checklist at close: 9 of 11 complete, 2 outstanding, and the line still opens to the checks themselves.",
        route: "/reports/close-log",
      },
    ],
  },
  {
    version: "2.84",
    date: "2026-10-30",
    headline: "Closing a month keeps the checklist as it stood, and the Month-End Close Log shows it.",
    changes: [
      {
        kind: "added",
        title: "The checklist, kept with each close",
        detail:
          "When you close a month, from Accounting or from Settings → Periods, the month-end checklist is worked out for that month and kept with the close: each check, whether it was done, outstanding, not applicable or could not run, and what it found. Before, the checklist was worked out only while you looked at it, and once the month was closed nobody could say what it had said.",
        route: "/accounting",
      },
      {
        kind: "added",
        title: "Checklist at close on the Month-End Close Log",
        detail:
          "Each Closed line says what its checklist said, such as 9 of 11 complete, 2 outstanding, and opens to the checks themselves. A month closed before this release, or reopened and closed again, shows the checklist of each close on its own line; one from before says No checklist kept. The export has the same column.",
        route: "/reports/close-log",
      },
    ],
  },
  {
    version: "2.82",
    date: "2026-10-30",
    headline: "Reconcile history links each account's last reconciliation to its report, and says when it was adjusted.",
    changes: [
      {
        kind: "added",
        title: "Report link and Adjusted tag on Reconcile history",
        detail:
          "Under Last reconciled, a Report link opens the report of the account's latest completed reconciliation: the statement bridged to the books, with the lines cleared and outstanding. When that reconciliation was completed with an adjusting entry, Status shows an Adjusted tag beside Reconciled, and holding the pointer over it shows the reason given. The Reconcile list already showed both for every reconciliation.",
        route: "/banking/reconcile/history",
      },
    ],
  },
  {
    version: "2.81",
    date: "2026-10-30",
    headline: "Customer and vendor statements open with what was owed before the period, so a payment in the period counts once.",
    changes: [
      {
        kind: "fixed",
        title: "A statement's opening and closing balance",
        detail:
          "The opening balance was what is still unpaid today on documents dated before the period, so a payment made during the period had already come off it, and came off again as a line. An invoice of $1,000.00 dated in August and paid in September made September's statement close at -$1,000.00. The opening is now everything dated before the first day, the same way the lines count it: each statement's closing balance is the next one's opening, and the closing is what was owed on the last day.",
        route: "/reports/customer-statement",
      },
      {
        kind: "fixed",
        title: "What a statement lists",
        detail:
          "Draft invoices, bills, credit memos and vendor credits are no longer listed: a draft is not owed until it is issued or posted. A write-off is now a line, on the customer's statement or the vendor's. An early payment discount taken on a bill is a line on the vendor's statement, dated with the payment that took it. The footnote now says how the balances are worked out, in place of a note that called point-in-time statements a later enhancement.",
        route: "/reports/vendor-statement",
      },
    ],
  },
  {
    version: "2.79",
    date: "2026-10-30",
    headline: "Review import adds a line the books only seem to have, and a CSV whose dates read two ways asks which.",
    changes: [
      {
        kind: "added",
        title: "Not the same thing, add it",
        detail:
          "Review import proposes Already in the books when a line's amount is already posted to the bank account, and Transfer when another account has the other side. When it is new money, such as a second payment of the same amount, click Not the same thing, add it under the line. It is marked Adding as a new entry and starts in Uncategorized Income or Expense, for coding later on Bank Transactions, or you choose the account. Posting turns the match down and adds the entry in one step, so either both happen or neither does. Undo puts the line back as it was proposed. Choosing an account for a line already in the books now does the same, where before it was refused.",
        route: "/banking",
      },
      {
        kind: "fixed",
        title: "Dates that read two ways in a CSV",
        detail:
          "When every date in a CSV could be read either way round, such as 03/04/2026, Import statement read them month first without a word. It now says so, shows what the file's first such date becomes each way (March 4, 2026 or April 3, 2026), and lets you choose. This browser remembers the choice for the account's next import. A file with any date over 12 in it, or with dates written with dots, reads as before.",
        route: "/banking",
      },
      {
        kind: "fixed",
        title: "Categorising a line whose match was turned down",
        detail:
          "A line whose suggested match you rejected on Banking could not be categorised: it was refused as already matched to the ledger. A rejected match no longer counts. Undo on a categorised line also takes back only the entry it was posted with, never the entry a rejected match pointed at.",
        route: "/banking",
      },
    ],
  },
  {
    version: "2.78",
    date: "2026-10-29",
    headline: "Pages with a table download about 49 KB less.",
    changes: [
      {
        kind: "changed",
        title: "Less to download on most pages",
        detail:
          "The page header, the table, its pager, status tags and empty states were sent again with every page that used them. They now come once, with the app itself, and each page reuses them. Pages with a table, such as Pay Bills, Reconcile, Reports, Fixed Assets and Estimates, download about 49 KB less the first time they open; the few pages without a table carry a few kilobytes more. Nothing on screen changes.",
      },
    ],
  },
  {
    version: "2.77",
    date: "2026-10-29",
    headline: "Every sentence the app writes about money prints it as $1,234.56.",
    changes: [
      {
        kind: "fixed",
        title: "Dollar signs in alerts, checks and explanations",
        detail:
          "Sentences the app writes for you printed amounts as bare numbers, like out by 1,234.56. They now print $1,234.56, the same as every figure beside them: the Dashboard's alerts and month-end checklist, control account checks on GL Posting, the Sales, Purchases and Inventory overview checks, Inventory Review, an unbalanced adjustment on Analysis, the principal and interest split proposed for a loan payment, credit limit messages, and the summary after a statement import. The amounts themselves are unchanged.",
        route: "/dashboard",
      },
    ],
  },
  {
    version: "2.76",
    date: "2026-10-29",
    headline: "Pay Bills prints its warning in dollars, and DSO stops reading in thousands of days.",
    changes: [
      {
        kind: "fixed",
        title: "Money in the Pay Bills warning",
        detail:
          "The line above the pay run printed its total as a bare number, such as 12345.00 in total, with no dollar sign or thousands separator, over an Overdue figure of $12,345.00. It now prints $12,345.00, the same as the figures under it, and so does the early payment discount it mentions and the discount reason on each bill.",
        route: "/pay-bills",
      },
      {
        kind: "fixed",
        title: "DSO when little was invoiced",
        detail:
          "Days sales outstanding measures what is owed against what was invoiced in the last 90 days. When more is owed than those 90 days invoiced, it came out in the thousands of days. Customer Credit, the credit check on a new invoice, and the export now say Over 90 days instead; the export leaves that cell blank and says why under its title. Figures inside 90 days are unchanged.",
        route: "/reports/customer-credit",
      },
    ],
  },
  {
    version: "2.75",
    date: "2026-10-29",
    headline: "Payments, Pay Bills, Journal and an invoice's lines keep to the screen.",
    changes: [
      {
        kind: "fixed",
        title: "Four more lists keep to the screen",
        detail:
          "Payments, Pay Bills, Journal and the lines of an invoice now keep to the screen like every other list. On a phone each row's name stays in view and the table scrolls sideways to the rest, where before a column could be squeezed to nothing. The amounts take the same width as every other money column.",
        route: "/payments",
      },
      {
        kind: "changed",
        title: "Pay bills dialog and Journal",
        detail:
          "In the Pay bills dialog the open bills' columns are sized to what they hold, so the discount and the payment box get the room they need. Journal shows 20 entries a page instead of 10, with the page-size picker every other list has, and an opened entry's lines are sized the same way.",
        route: "/journal",
      },
    ],
  },
  {
    version: "2.74",
    date: "2026-10-29",
    headline: "Every company gets a snapshot every night.",
    changes: [
      {
        kind: "changed",
        title: "A snapshot of every company, every night",
        detail:
          "The nightly snapshot used to cover three companies, the ones waiting longest, so with seven companies each one went two or three days between snapshots. It now covers every company each night, longest waiting first. If a night ever runs short of time, the companies it did not reach go first the next night. Settings › Backups lists one row per night from now on, Skipped where the books did not change.",
        route: "/settings/backups",
      },
    ],
  },
  {
    version: "2.73",
    date: "2026-10-29",
    headline: "Approvals fits a phone, and Overdue figures follow dark mode.",
    changes: [
      {
        kind: "fixed",
        title: "Approvals on a phone",
        detail:
          "The Pending and Decided lists on Approvals ran wider than a phone's screen, with the request's title squeezed out. They now keep to the screen like every other list: each request's title is in view, and the table scrolls sideways to the amount, reason and the Approve and Reject buttons.",
        route: "/approvals",
      },
      {
        kind: "fixed",
        title: "Overdue figures in dark mode",
        detail:
          "The red Overdue total on Customer Credit and on Pay Bills' pay run was still drawn in light mode's deep red on a dark page. It now uses dark mode's brighter red, like the rest of 2.72.",
        route: "/reports/customer-credit",
      },
    ],
  },
  {
    version: "2.72",
    date: "2026-10-29",
    headline: "Dark mode draws every color in its dark shade.",
    changes: [
      {
        kind: "fixed",
        title: "Red and green amounts, warnings and charts in dark mode",
        detail:
          "About sixty colors were drawn in their light-mode shade on a dark page, so deep reds, greens and blues sat on dark navy and were hard to read. They now use dark mode's brighter shades: red and green amounts in lists, Transaction List and bank lines; the red and amber figures on summary cards such as Recurring, GL Posting, Inventory Review and Customer Credit; the Dashboard's bars and activity dots; and the bars, lines and grid of the financial and cash forecast charts. Light mode is unchanged.",
      },
      {
        kind: "fixed",
        title: "Sign-in page in dark mode",
        detail:
          "The page behind the sign-in and two-step boxes was light gray in dark mode. It is now dark, like the rest of the app.",
      },
      {
        kind: "fixed",
        title: "Screenshots attached to a report in dark mode",
        detail:
          "Report a problem captures the page behind it. In dark mode it was captured on a white ground, which turned pale text unreadable; it now takes the dark card color.",
      },
    ],
  },
  {
    version: "2.71",
    date: "2026-10-29",
    headline: "Settings › Users shows each person's email on a phone.",
    changes: [
      {
        kind: "fixed",
        title: "Users on a phone",
        detail:
          "On a phone the Users list had no Email column at all: Role, Status, MFA and Last sign-in took the whole screen and the address was squeezed to nothing. The list now keeps to the screen like every other list, with each person's email and name in view and the table scrolling sideways to the rest.",
        route: "/settings/users",
      },
    ],
  },
  {
    version: "2.70",
    date: "2026-10-29",
    headline: "Approval Policies fits a phone, and grey second lines are readable in dark mode.",
    changes: [
      {
        kind: "fixed",
        title: "Approval Policies on a phone",
        detail:
          "On a phone the action names filled the screen and every switch sat off its edge. The table now keeps to the screen like every other list: each action and its Approval required switch are in view, and the table scrolls sideways to Threshold and Segregation of duties. A long description ends in an ellipsis; hold or hover over it to read the rest.",
        route: "/settings/approvals",
      },
      {
        kind: "fixed",
        title: "Grey second lines in dark mode",
        detail:
          "In dark mode, the small grey line under a row's main text, in lists such as Invoices, Bills, Customers and General Ledger, was nearly the color of the row behind it. It is now the lighter grey dark mode uses for secondary text everywhere else. Light mode is unchanged.",
      },
    ],
  },
  {
    version: "2.69",
    date: "2026-10-29",
    headline: "Approval Policies opens with how many actions need approval today.",
    changes: [
      {
        kind: "changed",
        title: "Approval Policies says how many policies are on",
        detail:
          "The notice at the top now leads with the count from what is saved, for example Approval is on for 5 of 7 controlled actions. It used to end with Every policy starts off, which read like the state of your books even with policies on; it now says a new company starts with every policy off.",
        route: "/settings/approvals",
      },
    ],
  },
  {
    version: "2.68",
    date: "2026-10-27",
    headline: "Two-step sign-in is optional again, and you can turn your own off.",
    changes: [
      {
        kind: "changed",
        title: "Two-step sign-in is no longer required",
        detail:
          "At the owner's decision, admins and accountants no longer need two-step sign-in by a deadline, and the bar counting the days down is gone. Anyone can still set it up from their name, top right; once it is on, every sign-in asks for the code and a password alone opens nothing.",
        route: "/account/two-step",
      },
      {
        kind: "added",
        title: "Turn off your own two-step sign-in",
        detail:
          "Your name › Two-step sign-in has Turn off two-step sign-in once it is on. Your password alone opens your books again, and the audit log records it.",
        route: "/account/two-step",
      },
    ],
  },
  {
    version: "2.67",
    date: "2026-10-27",
    headline: "The sign-in page no longer loops after a sign-out on another device.",
    changes: [
      {
        kind: "fixed",
        title: "Sign-in works again after being signed out elsewhere",
        detail:
          "When a session was ended from somewhere else, such as a sign-out of every device, the browser could bounce between the sign-in page and the dashboard until it gave up with \"redirected you too many times\". The sign-in page now checks the session with the server and, when it has ended, shows the sign-in form.",
      },
    ],
  },
  {
    version: "2.66",
    date: "2026-10-27",
    headline: "Two-step sign-in is required for admins and accountants, with seven days to set it up.",
    changes: [
      {
        kind: "changed",
        title: "Admins and accountants need two-step sign-in",
        detail:
          "Each company gives its admins and accountants seven days from this release to set up two-step sign-in. Until then a bar at the top counts the days down with a link to set it up. After that, an admin or accountant without it is taken straight to set it up when they sign in, and the database gives a session without the code nothing. Sales and viewers are not affected; for them it stays recommended.",
        route: "/account/two-step",
      },
      {
        kind: "changed",
        title: "Creating and restoring companies needs two-step sign-in too",
        detail:
          "Platform administrators, who create companies and restore backups, need a session that has passed the second step from the same deadline.",
        route: "/settings/companies",
      },
    ],
  },
  {
    version: "2.65",
    date: "2026-10-27",
    headline: "Two-step sign-in: a code from an app on your phone after the password, and once it is on, a password alone opens nothing.",
    changes: [
      {
        kind: "added",
        title: "Two-step sign-in",
        detail:
          "Anyone can add a second step to their sign-in from their name, top right › Two-step sign-in: scan a code with an authenticator app such as Google Authenticator, Microsoft Authenticator or 1Password, then enter the six digits it shows. From then on every sign-in asks for the code, and the database refuses a session that has not given it, even outside the screens. It is recommended now; 2.66 requires it for admins and accountants.",
        route: "/account/two-step",
      },
      {
        kind: "added",
        title: "Reset two-step sign-in for a lost phone",
        detail:
          "Settings › Users, the person's row, Reset two-step sign-in: someone who holds Manage users removes another member's second step, with a reason kept in the audit log. They sign in with their password and set it up again.",
        route: "/settings/users",
      },
      {
        kind: "changed",
        title: "Long lists check access once, not once per row",
        detail:
          "Every list asked whether the reader belonged to the company once for each row it returned, so twenty thousand journal lines meant twenty thousand checks. It now asks once per list, which is what made adding the second-step check free.",
      },
    ],
  },
  {
    version: "2.64",
    date: "2026-10-27",
    headline: "The Line items heading keeps its own line on New invoice.",
    changes: [
      {
        kind: "fixed",
        title: "Line items no longer splits beside the dates on New invoice",
        detail:
          "A sales user's New invoice form has no New customer button, and the Line items heading rose beside Due date, broken over two lines. It now always starts a line of its own, on invoices, estimates and sales receipts.",
        route: "/invoices",
      },
    ],
  },
  {
    version: "2.63",
    date: "2026-10-27",
    headline: "Sales prepares invoices and an accountant issues them, and sales sees attached documents.",
    changes: [
      {
        kind: "added",
        title: "Sales can create draft invoices",
        detail:
          "A sales user now has New invoice on Invoices and fills in the draft for an existing customer; an admin or accountant checks it and issues it to the ledger. Sales still cannot issue, void or write off an invoice, or add a customer. It is a new permission, Create draft invoices, which Settings › Permissions can switch off per role.",
        route: "/invoices",
      },
      {
        kind: "changed",
        title: "Sales sees the documents attached to what it reads",
        detail:
          "Read supporting documents is now on for sales, as it is for viewers, so a sales user can open the receipt or contract behind an invoice. Uploading and archiving stay with admins and accountants.",
        route: "/settings/permissions",
      },
    ],
  },
  {
    version: "2.62",
    date: "2026-10-27",
    headline: "Follow-ups from the independent access audit: at most two admins, a truthful MFA note, reasons a screen reader can hear, and a check anyone can run.",
    changes: [
      {
        kind: "changed",
        title: "A company has at most two admins",
        detail:
          "Admin is the role with every permission on, and one company had six. A company now has at most two admins holding access, and a third is refused however it would arrive: a new user, an existing account, a role change or a suspended admin coming back. Settings › Users greys out Admin once there are two; to change who they are, make one of them an accountant first. At most two people can create or restore companies.",
        route: "/settings/users",
      },
      {
        kind: "fixed",
        title: "Users no longer says multi-factor sign-in is required",
        detail:
          "Settings › Users said admins, accountants and sales users must enroll in multi-factor authentication, while nothing required it and nobody had. It now says it is recommended and not yet required; the MFA column still shows who has it.",
        route: "/settings/users",
      },
      {
        kind: "fixed",
        title: "A greyed-out permission switch says why, to a screen reader too",
        detail:
          "The note on a switch a role cannot use, such as Only admins and accountants can use this, appeared only on hover, which a keyboard or screen-reader user never reaches. It is now part of the switch's spoken name.",
        route: "/settings/permissions",
      },
      {
        kind: "added",
        title: "A check from outside that the database refuses what the screens hide",
        detail:
          "With a Sales account made for the purpose on the sample company, npm run verify:access-denials signs in as that user and tries, through the same API the browser uses, nine actions the role may not take, direct writes to the tables and another company's books, then the same session after the account is suspended. The permission guide explains how to run it.",
        route: "/settings/users",
      },
    ],
  },
  {
    version: "2.61",
    date: "2026-10-26",
    headline: "Master data can no longer be changed around its screens, and the permission guide is in the repository.",
    changes: [
      {
        kind: "fixed",
        title: "Accounts, customers, vendors and the rest of the master data are read-only except through their screens",
        detail:
          "Since 2.60 every screen saves master data through the database's own checks. Now nothing else can write it: the chart of accounts, customers, vendors, products and services, tax codes, bank accounts and rules, cards and loans, related companies, the banking preferences and recurring schedules change only that way. Nothing changes on the screens.",
        route: "/accounts",
      },
      {
        kind: "added",
        title: "A guide to who can do what",
        detail:
          "Settings › Permissions and Settings › Users now come with a written guide, in English and Vietnamese: the four roles, every permission and who can use it, two-person approval, how a departing person is removed, and a quarterly access review. The System guide's Control who can do what workflow carries the same steps.",
        route: "/settings/permissions",
      },
    ],
  },
  {
    version: "2.60",
    date: "2026-10-26",
    headline: "Accounts, customers, vendors, products and the rest of the master data are saved only the way their screens save them.",
    changes: [
      {
        kind: "changed",
        title: "Master data is saved through the database's own checks",
        detail:
          "The chart of accounts, customers, vendors, products and services, tax codes, bank accounts, bank rules, cards and loans, related companies, the banking preferences and recurring schedules are now saved through functions that ask for the same role or permission as before and save only what their screen edits. An account's code and a customer's currency stay as they were set, and a schedule's status and run history change only by pausing, resuming or running it. Nothing changes on the screens.",
        route: "/accounts",
      },
      {
        kind: "changed",
        title: "Permissions shows which switches a role can use",
        detail:
          "Posting bills, issuing invoices, closing periods and the other bookkeeping actions also need the admin or accountant role, and reopening a period or a reconciliation needs an admin, so turning one of those on for another role changed nothing. Those switches are now greyed out, with a note saying who can use them, and such a grant is refused.",
        route: "/settings/permissions",
      },
    ],
  },
  {
    version: "2.59",
    date: "2026-10-26",
    headline: "Every switch in Settings › Permissions now decides what a role may do.",
    changes: [
      {
        kind: "fixed",
        title: "Nine permissions that were for show now take effect",
        detail:
          "Issuing and voiding invoices, posting and voiding bills, reversing journal entries, completing reconciliations, closing periods, and approving purchase orders and match variances were marked Advisory: turning one off for a role changed nothing. Each is now checked before the action runs, and the button is hidden from anyone without it. Nobody's access changes today, because no company had changed these switches.",
        route: "/settings/permissions",
      },
      {
        kind: "changed",
        title: "Closing a period follows its permission",
        detail:
          "Closing was for admins only, while the matrix showed accountants holding Close accounting periods. Accountants no longer hold it by default, so nothing changes for them; an admin can now give it to an accountant, and they can then close from Settings › Accounting periods or the accounting dashboard. Reopening stays with admins.",
        route: "/settings/periods",
      },
      {
        kind: "fixed",
        title: "Settings save for whoever their card opens for",
        detail:
          "Company profile, Work policy, Accounting periods, Purchasing tolerances, Users, Permissions and Approval policies opened for a permission but saved only for admins. Each now saves for the same permission its card opens for. Admins hold all of them, so nothing changes for anyone today.",
        route: "/settings",
      },
      {
        kind: "fixed",
        title: "New companies start with the same locks as the others",
        detail:
          "A company created from Settings › Companies was given more database access than the existing ones: the table rules still refused the writes the last releases locked, but a new company did not match the others. New companies now get exactly the access the existing ones have, and the existing ones were brought into line with each other.",
        route: "/settings/companies",
      },
    ],
  },
  {
    version: "2.58",
    date: "2026-10-26",
    headline: "Bank lines, reconciliations, purchase orders and sales tax payments change only through the steps that post them.",
    changes: [
      {
        kind: "fixed",
        title: "Banking and purchasing records can no longer be changed around the books",
        detail:
          "A staff member could change imported bank lines, completed reconciliations, purchase orders, goods receipts, sales tax payments, reversal links, currencies and the purchasing tolerances directly through the data interface, without the period check, the posting and the matching the screens always go through. These records are now read-only except through those steps. Nothing changes on the screens: importing, coding, reconciling, ordering, receiving, paying sales tax and reversing entries work as before.",
        route: "/banking",
      },
    ],
  },
  {
    version: "2.57",
    date: "2026-10-26",
    headline: "Add someone who already signs in to OneBook to another company, and every access change now goes through the screens that record it.",
    changes: [
      {
        kind: "added",
        title: "Add existing account",
        detail:
          "Settings › Users has a new Add existing account button for someone who already signs in to OneBook for another company. Enter the email they sign in with and choose their role here; they keep their password and can open this company at once. Until now this could not be done on screen, because Add user always creates a new sign-in and refused an email that already had one.",
        route: "/settings/users",
      },
      {
        kind: "fixed",
        title: "Users, permissions, periods and the audit log change only through the screens",
        detail:
          "An administrator could change users, the permission matrix, approval policies, accounting periods and the company settings history directly through the data interface, without the reason, the approval or the audit entry the screens require, and staff could add rows to the audit log. These are now read-only except through the screens that check and record each change. Nothing changes on the screens themselves.",
        route: "/settings/users",
      },
      {
        kind: "changed",
        title: "Restoring a backup is for platform administrators",
        detail:
          "Restoring a backup creates a new company, and creating a company has always been reserved for platform administrators. The restore screen did not ask, so any company administrator could do it. Now only a platform administrator sees Restore on Settings › Backups; anyone else who opens a restore link is told to ask one.",
        route: "/settings/backups",
      },
    ],
  },
  {
    version: "2.56",
    date: "2026-10-26",
    headline: "A company's reports answer only the people who belong to it.",
    changes: [
      {
        kind: "fixed",
        title: "Reports answer only the company's own people",
        detail:
          "Some report and lookup functions answered any signed-in OneBook user who called them directly, outside the screens, even someone with no place in that company or someone who had been suspended. Each now checks first that the person holds a role in the company and refuses everyone else. Nothing changes for the people in a company: every screen and report reads as before, and suspending someone now stops their reports too.",
        route: "/reports",
      },
    ],
  },
  {
    version: "2.55",
    date: "2026-10-26",
    headline: "On a phone, lists keep every column: the name column no longer disappears.",
    changes: [
      {
        kind: "fixed",
        title: "Lists on a phone show every column",
        detail:
          "On a phone, 40 lists across the app drew one or two columns zero wide, and nothing showed they were there: Customer on Invoices, Estimates and Sales Receipts, Vendor on Bills and Expenses, Description on Banking, Name on Products & Services, and the main column of many reports. Each list now keeps every column at least wide enough to read and scrolls sideways inside its own frame, with the headings moving with the rows. On a computer screen nothing changes.",
        route: "/invoices",
      },
    ],
  },
  {
    version: "2.54",
    date: "2026-10-24",
    headline: "Invoices, bills, payments, expenses and credits can be changed only by the steps that post them.",
    changes: [
      {
        kind: "fixed",
        title: "Sales and purchase documents can no longer be written around the books",
        detail:
          "A signed-in staff member could change an invoice, bill, payment, expense, credit memo, vendor credit, refund or write-off, or its lines, directly through the data interface, without going through Issue, Post, Pay or Void. The screens never did this, but such a change would not reach the journal, so Accounts Receivable or Payable could stop agreeing with the ledger. These documents are now read-only except through the steps that post them; everything on the screens works as before.",
        route: "/invoices",
      },
    ],
  },
  {
    version: "2.53",
    date: "2026-10-24",
    headline: "Sales Receipts: a sale the customer pays for on the spot is recorded, and posted, in one step.",
    changes: [
      {
        kind: "added",
        title: "Sales Receipts",
        detail:
          "Sales › Sales Receipts, and Sales receipt in the New menu, record a sale paid there and then by cash, check, card or transfer. Choose the customer and the lines as on an invoice and where the money went; Save and post numbers it SR-000001 onwards and posts the sale and the money together, so nothing goes to Accounts Receivable. The money goes to the first bank account unless you choose another, or 1210 Undeposited Funds for takings banked later. Its tax is collected tax on Sales Tax, its income is the customer's on Sales by Customer, an item kept in stock comes off the shelf, and Download PDF prints a Sales Receipt that ends Paid in full. A saved receipt is not edited: Void it with a reason and enter the sale again.",
        route: "/sales-receipts",
      },
    ],
  },
  {
    version: "2.52",
    date: "2026-10-24",
    headline: "Attachments can be uploaded and opened: they no longer wait for a virus scanner that was never set up.",
    changes: [
      {
        kind: "changed",
        title: "Attachments work without a virus scanner",
        detail:
          "The paperclip on invoices, bills, expenses, journal entries, fixed assets, purchase orders, payments and bank transactions now uploads a file straight away. Uploading used to be switched off until a malware scanner was set up, and none ever was; that requirement is gone, with the Scan button and the nightly scan. The files stay private: only PDF, image, CSV, Excel and Word files up to 10 MB are taken, only people allowed to read documents can open them, each link lasts one minute, a download is saved rather than opened in the browser, and every preview and download is logged.",
        route: "/invoices",
      },
      {
        kind: "fixed",
        title: "An attached file's name reads across the drawer",
        detail:
          "In the attachments drawer, a file's Preview, Download, Controls and Archive buttons sat beside its name and left it so narrow that the name ran down the drawer a letter at a line. The buttons now sit under the name, the count reads 1 file rather than 1 files, and the help buttons step out of sight while any drawer is open.",
      },
    ],
  },
  {
    version: "2.51",
    date: "2026-10-24",
    headline: "The System guide is redesigned: four tabs, workflows grouped by area with numbered steps, and notes that match the version you are on.",
    changes: [
      {
        kind: "changed",
        title: "A redesigned System guide",
        detail:
          "The Guide button opens a wider guide in four tabs. This screen shows where you are and the workflows that start or pass through it. Workflows groups all 16 by area, from Sales to Controls & support; each says what it is for and how many steps it has, and opens to numbered steps naming the button and the page it is on. What's new lists every release on one line, newest first and newly released ones marked New, to open for the details. About OneBook holds the notes that used to sit at the bottom. The search still looks through the workflows and the release notes at once. The guide now loads the first time Guide is pressed, so every other page loads a little less.",
      },
      {
        kind: "fixed",
        title: "The guide says which version you are on and what the figures are",
        detail:
          "The guide no longer calls this version 1, a first release in a test round, or says every figure is test data. It names the version this browser is running, and says per company whether its figures are invented, in a sample company, or real records, in live books.",
      },
      {
        kind: "fixed",
        title: "The help buttons no longer cover the guide",
        detail:
          "Report, Ask AI and Guide stay out of sight while the guide or Ask AI is open, instead of sitting on its last lines with a tooltip over the text.",
      },
    ],
  },
  {
    version: "2.50",
    date: "2026-10-24",
    headline: "Bank feed syncs keeps the bank's name on one line.",
    changes: [
      {
        kind: "fixed",
        title: "The bank's name no longer breaks over three lines in Bank feed syncs",
        detail:
          "The Skipped column added in 2.48 left the Bank column so narrow that a name like First Platypus Bank broke over three lines beside its Disconnected tag. The count columns are narrower now, and the tag moves under the name when the two do not fit side by side.",
        route: "/banking",
      },
    ],
  },
  {
    version: "2.49",
    date: "2026-10-24",
    headline: "A new company has its company settings from the start, and the Beancount export no longer stops when they were never saved.",
    changes: [
      {
        kind: "fixed",
        title: "A new company starts with its company settings",
        detail:
          "Creating a company now also saves its company settings, under the name it was created with, on the defaults Settings › Company shows: US dollars, January, the accrual basis and the default time zone. Until now a company had no settings at all until someone saved Settings › Company, so the Beancount export refused to run and every screen that reads the time zone or the fiscal year used a default nobody had chosen.",
        route: "/settings/company",
      },
      {
        kind: "fixed",
        title: "The Beancount export works before company settings are saved",
        detail:
          "When a company's settings have never been saved, Beancount Export no longer says the ledger could not be read. The file takes its title from the company list, and the page says so, with a link to Settings › Company to set the company's own legal name, time zone and fiscal year.",
        route: "/accounting/beancount",
      },
    ],
  },
  {
    version: "2.48",
    date: "2026-10-24",
    headline: "Connecting a bank no longer brings in a second copy of the transactions already imported from its statements.",
    changes: [
      {
        kind: "changed",
        title: "A bank feed skips lines already in OneBook",
        detail:
          "Connecting a bank brings in about the last 6 months of its transactions, so an account whose statements were already imported would have had those lines twice in Bank Transactions. Connect bank now starts each account's feed on the date of its last line already in OneBook, and the date can be changed or cleared; lines dated before it are skipped. From that date on, a transaction is skipped when the account already holds a line of the same amount dated within 2 days of it, from a statement import or from an earlier connection to the same bank. Each line already here stands for one transaction only, so two identical charges are still two lines. A pending transaction is brought in, and the posted one that replaces it is checked when it arrives. Nothing from a bank feed is ever posted to the books without someone coding or matching it.",
        route: "/banking",
      },
      {
        kind: "added",
        title: "Bank feed syncs show what was skipped",
        detail:
          "Bank feed syncs has a Skipped column, and the message after Connect and synchronize or Sync now says how many lines were skipped as already in OneBook or dated before the feed's start. A sync that only skipped lines is listed too.",
        route: "/banking",
      },
    ],
  },
  {
    version: "2.47",
    date: "2026-10-23",
    headline: "Credit cards' unreconciled activity is on the dashboard and in the month-end checklist, and a phone in dark mode no longer shows a white band below a short page.",
    changes: [
      {
        kind: "added",
        title: "Unreconciled card activity on the dashboard",
        detail:
          "The dashboard's Exception exposure now shows what a credit card kept under Banking has posted that no completed reconciliation holds, as its statement prints it: what is owed is positive. Until now only bank accounts were counted, so a card's unreconciled charges were missed. A company with no card under Banking sees no change.",
        route: "/dashboard",
      },
      {
        kind: "added",
        title: "Credit cards in the month-end checklist",
        detail:
          "The period close checklist on the accounting dashboard now has its own step for credit cards: every card under Banking needs a completed reconciliation covering the period end, and no card line before it may be unmatched. Each card is checked on its own, and a card that is behind is named with the date its last statement ends. The bank's step now counts bank accounts only, so a card's reconciliation can no longer make it read reconciled.",
        route: "/accounting",
      },
      {
        kind: "fixed",
        title: "No white band below a short page in dark mode",
        detail:
          "On a phone in dark mode, a page shorter than the screen showed a white band below it. The page's own background now runs the full height of the screen.",
      },
    ],
  },
  {
    version: "2.46",
    date: "2026-10-23",
    headline: "A credit card is reconciled from its PDF statements: their balances are read, and each month is signed off when the books come to them.",
    changes: [
      {
        kind: "added",
        title: "Reconcile a credit card from its PDF statements",
        detail:
          "Reconcile from statement files now takes a credit card's PDF statements, one or many. From each it reads the summary every card statement prints — the closing date, the previous balance and the new balance — and checks that the summary adds up before using it. The transactions are the books' own, from the card's CSV imported under Banking: a month is signed off when the card's lines to its closing date come to its new balance, and the run stops at the first month that does not, saying by how much. Nothing is imported, categorized or posted. Amounts are shown as the statements print them: what is owed is positive.",
        route: "/banking/reconcile",
      },
      {
        kind: "changed",
        title: "A card's CSV is dated by its post date",
        detail:
          "When a card's CSV has a Post Date column, Import statement dates each line by it, because a card statement counts a charge in the cycle it posts in: a charge made on the 29th and posted on the 1st belongs to next month's statement.",
        route: "/banking",
      },
    ],
  },
  {
    version: "2.45",
    date: "2026-10-23",
    headline: "A credit card can be added under Banking: its transactions imported and coded in Bank Transactions, and its statements reconciled in Bank Reconciliation.",
    changes: [
      {
        kind: "added",
        title: "Credit cards in Bank Transactions and Bank Reconciliation",
        detail:
          "Add account under Banking now offers Credit card as a kind of account, attached to a Credit Card ledger account, or a new one created there. Its CSV, OFX or QFX statement is imported into Bank Transactions like a bank's, and each charge is coded to an expense, as the card's file signs it: a charge negative, a payment positive. A payment line on the card is matched to the entry the checking account already posted, so it is never coded twice. In Bank Reconciliation a card is shown the way its statement prints it: the balance owed and charges positive, payments and credits negative; the statement balance owed is typed as printed, and the reconciliation report reads in charges and payments. A card is never flagged as below zero, it stays out of the cash figures, and its purchases teach the coding suggestions.",
        route: "/banking",
      },
      {
        kind: "changed",
        title: "A card's PDF statements are not read yet",
        detail:
          "A card statement's PDF prints charges positive beside a summary block, so for a credit card the import dialog asks for the card's CSV (or OFX/QFX) with the previous and new balances typed, and Reconcile from statement files is not offered; a card is reconciled one statement at a time.",
        route: "/banking/reconcile",
      },
    ],
  },
  {
    version: "2.44",
    date: "2026-10-23",
    headline: "Reconciling from statement files checks the statements against the books, and never imports or codes a line Bank Transactions already holds.",
    changes: [
      {
        kind: "fixed",
        title: "A statement reconciled after its lines came in another way is not imported again",
        detail:
          "When a month's lines were already in Bank Transactions from a CSV export, a bank feed or the books, Reconcile from statement files imported the PDF statement's lines a second time, worded the bank's other way, and they waited in Bank Transactions to be coded again. Now a statement line already there on the same day for the same amount is left exactly as it is, as Import statement already leaves it: only lines Bank Transactions does not hold go in, and nothing is posted. After a run the summary says how many lines were already there and how many were added. When a month is signed off, a line waiting in Bank Transactions is matched to the entry the reconciliation cleared, so it is not coded twice, and Add all to the books codes the line already there instead of asking for the statement to be imported again.",
        route: "/banking/reconcile",
      },
    ],
  },
  {
    version: "2.43",
    date: "2026-10-22",
    headline: "A bank's CSV is read whatever its layout: a title above the headings, no headings at all, other wordings, semicolons, and a running balance found by itself.",
    changes: [
      {
        kind: "changed",
        title: "Statement CSVs in more layouts",
        detail:
          "Import statement and Reconcile from statement files now read a CSV the way the approved design does. A title, an account summary or a date range above the headings is set aside, and the dialog says how many rows. A file with no headings, or headings in another language, is read by what each column holds: dates, amounts, words, bare check numbers. A running balance is found from its own figures, and it is never taken for the money that moved. Files separated by semicolons or tabs are read too. Dates such as 31.07.2026, 7/31/26, 31 Jul 2026 and Jul 31, 2026 are understood. Columns the usual names already found are read exactly as before.",
        route: "/banking",
      },
    ],
  },
  {
    version: "2.42",
    date: "2026-10-22",
    headline: "Closing a month checks the rest of what the approved design checks: holding accounts, recurring entries, depreciation, changed reconciliations, duplicates and future dates.",
    changes: [
      {
        kind: "added",
        title: "Six more checks before a month is closed",
        detail:
          "The close checklist on Accounting now also asks: is anything left in Uncategorized, have the recurring entries due by the period end run, is depreciation posted to the period end, do past reconciliations still agree, is any entry recorded twice in the period, and is anything dated after today. Each one reads the books at the period end and says what it found, in the Exception Report's own words where they overlap. None of them stops the close; they say what is not final yet.",
        route: "/accounting",
      },
    ],
  },
  {
    version: "2.41",
    date: "2026-10-22",
    headline: "An invoice, a bill, an expense or a journal entry written by hand can be made to recur, straight from its list.",
    changes: [
      {
        kind: "added",
        title: "Make it recurring",
        detail:
          "Invoices, Bills, Expenses and Journal Entries have Make it recurring in a row's menu. It sets up a monthly schedule from that document, with the same lines, the same customer or vendor and its payment terms, on the document's day of the month. It first falls due on the next such day after today, which is a month after a recent document and never a date already past, and the message says where to change it. A document already set to recur is not set up twice. A document in a currency other than US dollars is refused, because a schedule makes its documents in dollars.",
        route: "/recurring",
      },
      {
        kind: "changed",
        title: "An expense's Void is in its row menu",
        detail: "An expense's actions sit behind the ⋯ menu, as a bill's do, with Void expense last.",
        route: "/expenses",
      },
    ],
  },
  {
    version: "2.40",
    date: "2026-10-22",
    headline: "A reconciliation's report reads the way a bank reconciliation does: what the bank confirmed, what it had not seen yet, and whether it still proves out.",
    changes: [
      {
        kind: "changed",
        title: "The reconciliation report bridges the statement to the books",
        detail:
          "The report sets out the statement's opening balance, what cleared and the closing balance; then the deposits and payments in the books that the bank had not seen yet, coming to the balance in the books on the statement date. Each of the four lists shows its lines and total, and a line under them says whether the reconciliation still proves out, and if not, which side has moved and by how much. It prints and exports like every other report. A payment outstanding on an older statement and cleared on a later one now stays on the older statement's report, where it was outstanding.",
        route: "/banking/reconcile",
      },
      {
        kind: "added",
        title: "Tick everything shown, and Clear the ticks",
        detail:
          "A reconciliation in progress can tick every ledger line at once, or clear every tick, as the approved design has it. Clearing asks first, and nothing is posted either way.",
        route: "/banking/reconcile",
      },
      {
        kind: "added",
        title: "Report and Adjusted in the list of reconciliations",
        detail:
          "Each reconciliation in the list has a Report link beside Open, and one closed with an adjusting entry says Adjusted, with the reason when you point at it.",
        route: "/banking/reconcile",
      },
    ],
  },
  {
    version: "2.39",
    date: "2026-10-22",
    headline: "The New menu pays bills and brings in a statement, two reports can show accounts holding nothing, and the guide searches the release notes.",
    changes: [
      {
        kind: "added",
        title: "Pay bills and Import a bank statement in the New menu",
        detail:
          "New transaction now offers Pay bills, and, set below the documents, Import a bank statement. With one bank account, or from a link that names the account, Import statement opens straight away. With several, Banking first asks which account the statement is for, so it never goes into whichever account happens to be listed first.",
        route: "/banking",
      },
      {
        kind: "added",
        title: "Show accounts with no balance",
        detail:
          "The Balance Sheet and the Trial Balance can list every account that has been posted to, at 0.00, in its own section, so a bank account that has been emptied or a card that has been paid off can be seen where it belongs. On the Trial Balance the 0.00 sits on the side the account's balance normally sits.",
        route: "/reports",
      },
      {
        kind: "added",
        title: "The guide finds the release notes",
        detail:
          "Searching the guide also searches what changed, release by release, so a button that moved is found in the note that says where it went. Typing a version, such as 2.38, finds that release.",
      },
    ],
  },
  {
    version: "2.38",
    date: "2026-10-22",
    headline: "Reconcile lists only the account you chose, and the Balance Sheet's bank panel sits under the figures.",
    changes: [
      {
        kind: "fixed",
        title: "Reconcile lists only the chosen account",
        detail:
          "Choosing another bank account on Reconcile kept the previous account's reconciliations in the table for several seconds, under the new account's name: \"never been reconciled\" above rows marked Completed that belonged to the other account. The table now shows it is loading until the chosen account's own reconciliations arrive.",
        route: "/banking/reconcile",
      },
      {
        kind: "changed",
        title: "Bank and cash accounts under the Balance Sheet's figures",
        detail:
          "The panel showing how far each bank account has been reconciled, and when cash was last counted, came after the chart. In the Accountant view that put it out of sight below the chart. It now sits right under the figures in both views.",
        route: "/reports",
      },
    ],
  },
  {
    version: "2.37",
    date: "2026-10-22",
    headline: "A transactions file that names its bank as the category is stopped, with the way to bring it in.",
    changes: [
      {
        kind: "fixed",
        title: "No transaction posted back into its own bank",
        detail:
          "On Import, a transactions file whose Chart of account column named the bank account itself could be imported once that name was pointed at the bank. Every row would have been posted as money leaving the bank and coming straight back, with nothing recorded as income or expense. Such a file is now stopped before the columns are agreed and again on the preview, and the import itself refuses it. The message says to correct that column, or to bring the file in under Banking → Import statement and give each line a category there.",
        route: "/settings/import",
      },
      {
        kind: "fixed",
        title: "One name listed once",
        detail:
          "A name used in both the Bank account and the Chart of account columns was listed twice under What this file needs, and counted as two names. It is listed once, marked as being in both columns.",
        route: "/settings/import",
      },
      {
        kind: "fixed",
        title: "The right bank named as having no bank record",
        detail:
          "When the file's bank name was not in the chart, its rows were posted to the account chosen in Post to bank account, and if that account had no bank record the notice named the file's bank name instead, sending you to Banking to add an account that does not exist. It now names the account chosen above, and says you can post to a bank that already has a record.",
        route: "/settings/import",
      },
      {
        kind: "changed",
        title: "Clearer advice for a name the chart does not have",
        detail:
          "A name in the file that is not in the chart of accounts no longer only says to import the chart of accounts first. It says to choose the account the name means under What this file needs, or to create it there.",
        route: "/settings/import",
      },
    ],
  },
  {
    version: "2.36",
    date: "2026-10-20",
    headline: "Empty lists say what goes in them and offer the next step, and a selected item is pale teal.",
    changes: [
      {
        kind: "changed",
        title: "Empty lists that say what to do",
        detail:
          "An empty list on Pay Bills, Sales Tax, Accounting Periods, Audit History or Approvals showed \"No data\", or a line of grey too pale to read. Each now says what would appear there and offers the step that fills it: Enter a bill, Pay bills, Create an invoice or Set up tax rates, Record payment, New rate, Generate periods, Show the latest changes or Clear filters, and Set up approval policies. On Approvals, the reason the queue is empty moved into the queue itself, in place of the two notices above it.",
        route: "/pay-bills",
      },
      {
        kind: "fixed",
        title: "No empty list while it is still loading",
        detail:
          "The pay run on Pay Bills said \"No open bills — nothing to pay\" for several seconds while an overdue bill was still on its way, and Accounting Periods showed \"No data\" before the year's periods arrived. Both now wait for their answer, and say so if it does not come, with a Try again button.",
        route: "/pay-bills",
      },
      {
        kind: "fixed",
        title: "Selected items in pale teal",
        detail:
          "In light mode, the selected option in a list or dropdown, such as the current company in the company switcher, and a selected table row were a heavy grey. They are now a pale teal. Any remaining line of text in an empty list is in the darker grey every other caption uses. Dark mode is unchanged.",
        route: "/dashboard",
      },
    ],
  },
  {
    version: "2.35",
    date: "2026-10-20",
    headline: "Notices are pale again in light mode, and say what they need to in fewer words.",
    changes: [
      {
        kind: "fixed",
        title: "Pale notices in light mode",
        detail:
          "Info and success notices in light mode sat in a heavy grey-green box on more than twenty pages, among them Approvals, the Accounting overview, Recurring, Backups, Users, Work policy, Import and the aging reports. They now have a pale teal or pale green background with a soft border, like the warning and error notices. Dark mode is unchanged.",
        route: "/approvals",
      },
      {
        kind: "changed",
        title: "Shorter notices",
        detail:
          "Long notices are cut to what you need to act on, most to one or two lines: Backups went from five lines to two, Users from four, and Approval policies, Work policy, Purchasing, Import, the 1099 Review, Inventory Review, Customer Credit and the AR aging allowance lost their explanations of why. On the Accounting overview, the checks waiting for the work policy are named by the setting they need instead of an internal code.",
        route: "/settings/backups",
      },
    ],
  },
  {
    version: "2.34",
    date: "2026-10-20",
    headline: "Journal entries show their amount, and the Journal Report gives descriptions room.",
    changes: [
      {
        kind: "added",
        title: "Amount on every journal entry",
        detail:
          "Journal Entries and the Journal Report listed each entry's number, date, source and description but not how much it moved, so an entry for $12 and one for $12,000 looked alike until you opened them. Both now have an Amount column: the entry's total debits, which a balanced entry's credits equal. The Journal Report's Copy, CSV, PDF and Excel carry it too, as Entry amount beside each line.",
        route: "/journal",
      },
      {
        kind: "fixed",
        title: "Journal Report descriptions on one line",
        detail:
          "The Journal Report's columns shared the table evenly, so the description had a fifth of it and ran four and five lines tall. Number, date, source, amount and status now take only the room they need and the description takes the rest, on one line; a longer one ends in … and reads in full when you point at it.",
        route: "/reports/journal",
      },
    ],
  },
  {
    version: "2.33",
    date: "2026-10-20",
    headline: "The Report, Ask AI and Guide buttons take less of the screen, and every page leaves room for them.",
    changes: [
      {
        kind: "changed",
        title: "Help buttons in one row",
        detail:
          "Report, Ask AI and Guide sat in three rows in the bottom-right corner, over figures and buttons on some twenty-five pages: totals on Sales Tax and Open Invoices, Issue on Invoices, Download and Restore on Backups, amounts on the Dashboard. They now sit in one row, a little over a third as tall, so far less of each page is underneath them.",
        route: "/invoices",
      },
      {
        kind: "changed",
        title: "A Hide button you can see",
        detail:
          "The button that collapses the help buttons was a faint dot above them. It is now a full button at the end of the row. Hidden, they become one round ? button, which still shows the dot when there are release notes you have not read, and they stay hidden until you open them again. On a phone they start hidden.",
        route: "/dashboard",
      },
      {
        kind: "fixed",
        title: "Room at the foot of every page",
        detail:
          "Every page leaves room at its foot for the help buttons, however tall they are, so the last row, a total or a button at the bottom can always be scrolled clear of them. On Sales Tax the net owed total sat under them even at the end of the page.",
        route: "/sales-tax",
      },
    ],
  },
  {
    version: "2.32",
    date: "2026-10-20",
    headline: "Every check says what it found, not what it was hoping to find.",
    changes: [
      {
        kind: "fixed",
        title: "Checks titled by their result",
        detail:
          "The checks on the Banking, Purchases, Sales and Inventory overviews were titled with what they test, so a failing one contradicted itself: \"Nothing owed is late — Needs attention\", \"Imported activity is accounted for — Blocked\". A failing check now says what it found, such as 1 bill is overdue, 47 imported lines are not accounted for, 16 accounts are not reconciled or 2 receipts are not applied. A check that could not run says it could not be checked. What passing means is still under each one, after Passes when.",
        route: "/banking/overview",
      },
      {
        kind: "fixed",
        title: "Nothing to check is not a pass",
        detail:
          "A check with nothing to look at no longer claims a success about nothing. Inventory Review said \"Every line of stock is moving\" over an empty table; it now says no stock is on hand on that date, and when there is stock it counts the items it looked at. The overviews say No bank feed is connected, No bank account to reconcile, No item is tracked as inventory or No fixed asset to depreciate, rather than Bank feeds are connected and the like, and mark them Nothing to check instead of Passed.",
        route: "/reports/inventory-review",
      },
    ],
  },
  {
    version: "2.31",
    date: "2026-10-20",
    headline: "Opening Balances says where it stands, and what Post is waiting for.",
    changes: [
      {
        kind: "fixed",
        title: "An empty form is not Balanced",
        detail:
          "Before anything was typed, Opening Balances said in green \"Balanced. Debit = Credit = 0.00 USD.\" It now says, in a neutral box, that nothing has been entered yet and how to start. Once there are balances it says Balanced when debits equal credits, or how much goes to Opening Balance Equity and on which side, with the debit and credit totals beside it. While a balance still has no account it says which line needs one, never Balanced.",
        route: "/opening-balances",
      },
      {
        kind: "changed",
        title: "Post says what it is waiting for",
        detail:
          "Post opening balances was disabled with no reason given. Beside it now is what posting needs, ticked off as it is done: an as-of date, at least one balance, and an account for every balance. Pointing at the disabled button says what is still missing.",
        route: "/opening-balances",
      },
      {
        kind: "fixed",
        title: "A balance without an account is no longer dropped",
        detail:
          "A line with an amount but no account counted in the totals on screen and was then left out when posting, so the entry posted was not the one shown. Post now waits until every balance has an account, and names the lines that do not.",
        route: "/opening-balances",
      },
    ],
  },
  {
    version: "2.30",
    date: "2026-10-19",
    headline: "The company list and the search field no longer run into each other.",
    changes: [
      {
        kind: "fixed",
        title: "Company list and search kept apart",
        detail:
          "On screens around 1024, 1280 and 1440 pixels wide, the company list at the top ran into the search field beside it: once the theme button started saying Light or Dark (2.28), the header ran short of room and the company list was squeezed until it sat on top of the search field. The company list now keeps its width and the search field gives way, with the same space between them on every screen. On a phone, where the theme button shows only its icon, it is square again, as it was before 2.28, so the company's name has its room back (PC-Test had read PC-…).",
        route: "/dashboard",
      },
      {
        kind: "changed",
        title: "The search field's hint fits",
        detail:
          "Where the search field is narrower than its hint, it now reads Search… rather than a cut-off Search invoices, bills, co…. On a screen wide enough it still says Search invoices, bills, contacts….",
        route: "/dashboard",
      },
    ],
  },
  {
    version: "2.29",
    date: "2026-10-19",
    headline: "No word is broken in half or cut off with no way to read the rest.",
    changes: [
      {
        kind: "fixed",
        title: "Words no longer break in half",
        detail:
          "Approvals gives each column the room its contents need, so a heading no longer breaks mid-word (Requested read Requeste over d). What kind of request it is now reads under the request, and when it was decided reads under its status. On Pay Bills, the reason a bill is listed no longer breaks (overdue read overdu over e), and its terms read under the due date.",
        route: "/approvals",
      },
      {
        kind: "fixed",
        title: "Nothing cut off at the edge",
        detail:
          "The work queue filters on the Dashboard and on the Banking, Purchases, Sales and Accounting overviews move onto a second row when there is not room for them, instead of being cut off at the card's edge (Approvals read Apprc, Dismissed read Dismissec). The sentence under the Dashboard's Work queue heading wraps instead of ending in …or autho. Search boxes on Bills, Credit Memos, Expenses, Items, Payments, Vendor Credits and Transaction List by Date are wide enough for their hint, and the account search in a bank line's Category column now reads Find account.",
        route: "/dashboard",
      },
      {
        kind: "changed",
        title: "Column headings on one line",
        detail:
          "Headings that stacked over two or three lines are shorter: Expense Number and Payment Number are Number, Was on the books is Book value, Past payments caught is Past matches, Waiting lines is Waiting, Next occurrence is Next date, Quantity Outstanding is Qty outstanding, Bought net of returns is Net purchases, and Statement ending (a date) is Statement date. The exports of Purchases & Inventory and Reconciliations use the same names. The Screenshot column in Feedback is wide enough for its heading.",
        route: "/expenses",
      },
      {
        kind: "fixed",
        title: "Whatever is cut is one hover away",
        detail:
          "Text cut short to fit a column now shows in full when you point at it: the second line under a vendor, customer or description, a bank account name, the work items on the Dashboard, a suggested account in Banking, and the company name in the header.",
        route: "/reports/transactions",
      },
    ],
  },
  {
    version: "2.28",
    date: "2026-10-19",
    headline: "The main button is in the same place on every page, and every icon button says what it does.",
    changes: [
      {
        kind: "changed",
        title: "The main button in the same place",
        detail:
          "On a list, the main button (New journal entry, Pay bills, New rule, New reconciliation, Record payment, New rate, New company, New count) is now at the right end of the bar above the table, where New invoice and New bill already were. It used to sit in a row of its own above the table on Journal, Pay Bills, Bank Rules, Reconcile, Sales Tax and Companies, and in the page heading on Stock Count. On a settings page, Save is under the form, first in its row, with Cancel or Discard beside it.",
        route: "/journal",
      },
      {
        kind: "changed",
        title: "Approval Policies has one Save changes button",
        detail:
          "Each policy used to be saved on its own, from a floppy-disk icon at the end of its row. Change as many policies as you like; each changed row is marked Unsaved, and Save changes under the table saves them all. Discard changes puts them back. Leaving the page with changes unsaved asks first.",
        route: "/settings/approvals",
      },
      {
        kind: "changed",
        title: "Icon buttons say what they do",
        detail:
          "The ⋮ button at the end of a row on Invoices, Bills, Estimates, Payments, Users and the work queues now says More actions when you point at it. The theme button shows a sun in the light theme instead of a light bulb, and on a wide screen it says Light, Dark or System beside the icon. The star on a report card, the delete button on a stock count line and the remove button on a file you attach to a report say what they do too.",
        route: "/invoices",
      },
    ],
  },
  {
    version: "2.27",
    date: "2026-10-19",
    headline: "Every report has the same bar, opens already run, and exports the same way.",
    changes: [
      {
        kind: "changed",
        title: "One report bar on every report",
        detail:
          "Every report now has the same bar. On the left are the dates, the report's own filters and Run report. On the right are the report's own actions, then Copy this report, CSV, PDF, Excel and Print, always in that order. The run button was called Run, Run report, Run review, Run statement or Apply depending on the page; it is Run report everywhere. Dates are chosen the same way everywhere too: a period such as This year with From and To, or a single As of date, or a tax year. Transaction List by Date now opens on This month, the first of the month to today, rather than on a Custom range to the month's last day. When the bar is too full for one line, the exports move below it rather than pushing Run report onto a line of its own.",
        route: "/reports",
      },
      {
        kind: "changed",
        title: "Reports open already run",
        detail:
          "AP Aging, AR Aging, Cash Flow, 1099 Review, Inventory Valuation and Analysis waited for Run and showed an empty page until then. They now open already run, as of today or for this year. Customer Statement, Vendor Statement and General Ledger need a customer, vendor or account first; until one is chosen the page says so, and choosing one runs the report.",
        route: "/reports/ar-aging",
      },
      {
        kind: "added",
        title: "Exports on every report",
        detail:
          "Cash Flow, the statements, General Ledger, Journal, Inventory Valuation, Inventory Review and Analysis had no export, and several reports had only CSV or only PDF and Excel. Every report now has Copy, CSV, PDF, Excel and Print, and each hands over what the screen shows, including the filters you have chosen. Statements and aging exports name document types and aging buckets in words.",
        route: "/reports/general-ledger",
      },
    ],
  },
  {
    version: "2.26",
    date: "2026-10-19",
    headline: "The header fits a phone, and the Purchases overview’s payment links open a page.",
    changes: [
      {
        kind: "fixed",
        title: "The header on a phone",
        detail:
          "On a phone the company list was drawn over the search field, New transaction, the theme switch and Approvals. The controls now sit on one row, with the company name shortened to the room left, and search takes the whole row below.",
        route: "/sales",
      },
      {
        kind: "fixed",
        title: "Unapplied supplier payments open Pay Bills",
        detail:
          "On the Purchases overview, “Payments are applied to bills” and each unapplied supplier payment linked to a page that does not exist. Both now open Pay Bills, where every supplier payment is listed with what is left unapplied, and the button says Review rather than Apply, because a payment already made cannot be applied to a bill from there.",
        route: "/purchases",
      },
    ],
  },
  {
    version: "2.25",
    date: "2026-10-19",
    headline: "Bank Reconciliation no longer spins for a company with no bank account.",
    changes: [
      {
        kind: "fixed",
        title: "Bank Reconciliation with no bank account says so",
        detail:
          "For a company with no bank account yet, Bank Reconciliation showed an empty account box, two disabled buttons and a table that kept loading. It now says there is no bank account to reconcile yet and takes you to Bank Transactions, where Add bank account creates one; once there is an account, reconciling works as before.",
        route: "/banking/reconcile",
      },
    ],
  },
  {
    version: "2.24",
    date: "2026-10-19",
    headline: "The overviews say when they were worked out once, under their subtitle.",
    changes: [
      {
        kind: "changed",
        title: "As of, currency, time zone and time in the subtitle",
        detail:
          "Sales, Purchases, Banking and Inventory overviews opened with a box that held “As of 10/17/2026 · USD · Eastern Time” and the time on its right and nothing on its left. Those facts are now one line under each overview’s subtitle, with “Computed at” and the time at the end, and the box is gone.",
        route: "/sales",
      },
      {
        kind: "changed",
        title: "“Computed at” once a page",
        detail:
          "The same time was printed up to three times on each overview: in the box, under the work list and under the checks. It is now printed once, in the subtitle. A section says it again only when its figures are more than ten minutes old, as “Last computed at … refresh before relying on it”.",
        route: "/banking/overview",
      },
    ],
  },
  {
    version: "2.23",
    date: "2026-10-17",
    headline: "Reconcile from statement files opens from its own address.",
    changes: [
      {
        kind: "fixed",
        title: "Reconcile from statement files no longer says Page not found",
        detail:
          "Opening /banking/reconcile/from-files directly, from a bookmark or from these release notes said Page not found, because the page needs to know which bank account to reconcile. It now takes you to Bank Reconciliation to choose the account; Reconcile from statement files there opens it for that account, as the button always did.",
        route: "/banking/reconcile",
      },
    ],
  },
  {
    version: "2.22",
    date: "2026-10-17",
    headline: "A table that fits on one page shows no pager, and a report’s total sits under its column.",
    changes: [
      {
        kind: "fixed",
        title: "No pager under a table that fits on one page",
        detail:
          "Vendor Balances, Expenses by Vendor and other lists showed “50 / page” under one to three rows. A table now shows its pager only when it runs to more than one page. If you pick another page size, the pager stays, so you can pick again.",
        route: "/reports/vendor-balances",
      },
      {
        kind: "fixed",
        title: "The total is the table’s last row",
        detail:
          "On Vendor Balances, Customer Balances, Expenses by Vendor and Sales by Customer, the Total sat in a box of its own below the pager. It is now the last row of the table, under the column it adds up.",
        route: "/reports/expenses-by-vendor",
      },
    ],
  },
  {
    version: "2.21",
    date: "2026-10-17",
    headline: "The Change Log reads in plain sentences and shows the changes to the books first.",
    changes: [
      {
        kind: "changed",
        title: "Change Log details in plain sentences",
        detail:
          "Details read like Status changed from Draft to Void, Due date set to 10/20/2026 and Memo cleared, instead of due_date: (empty) and lifecycle: dismissed. Amounts read as money ($4,265.00, not 426500), dates as 10/17/2026, stored codes as words (Other expense) and what someone typed in quotes. Actions read as words too: Matched by reconciliation, Statement file kept, Backed up, Uncategorized.",
        route: "/reports/change-log",
      },
      {
        kind: "changed",
        title: "System activity is hidden until you ask for it",
        detail:
          "Work queue states, statement files kept beside an import or a reconciliation, the bank lines a completed reconciliation matched on its own, backups and anything no person did made up a large part of the Change Log. They are hidden by default; the report says how many, and Show system activity brings them back. Exports follow what is shown.",
        route: "/reports/change-log",
      },
    ],
  },
  {
    version: "2.20",
    date: "2026-10-17",
    headline: "Status tags keep their whole border.",
    changes: [
      {
        kind: "fixed",
        title: "Long statuses no longer run past their border",
        detail:
          "On Invoices, Bills, Credit Memos, Vendor Credits, Payments, Pay Bills and Purchase Orders, a status such as Partially paid, Partially applied or Partially received ran past the right edge of its tag, which looked broken. The status column is wider, so these fit whole, and where a column is still too narrow the word is shortened inside a complete border; point at it to read it in full.",
        route: "/invoices",
      },
    ],
  },
  {
    version: "2.19",
    date: "2026-10-17",
    headline: "Every status reads the same way, and every button is written the same way.",
    changes: [
      {
        kind: "changed",
        title: "One look for every status",
        detail:
          "Statuses on Bills, Invoices, Credit Memos, Vendor Credits, Purchase Orders, Payments, Pay Bills, Expenses, Journal Entries, Accounting Periods, Approvals, Users, Reconcile, the 1099 report and the other reports now share one look: an icon, the word with a capital first letter, and a color that reads in dark mode as well as light. Statuses that showed as stored, such as open, received, void and not enrolled, now read Open, Received, Void and Not enrolled. Partial says what it means on each screen: Partially paid, Partially applied or Partially received.",
        route: "/bills",
      },
      {
        kind: "fixed",
        title: "Codes no longer show through",
        detail:
          "The dashboard's recent activity and the Transaction List showed an entry's source as stock_count or stock count; they now say Stock count and Bill payment like the rest of the books. Payment methods read Bank transfer and ACH, Company Settings shows the accounting basis as Accrual, and the Change Log reads Status: Draft → Issued.",
        route: "/reports/transactions",
      },
      {
        kind: "changed",
        title: "Status, not State",
        detail:
          "Estimates and Reconcile history called their status column State; it is Status, as on every other list. On the Number Sequence report the column that says whether a number has a document is now On file, and its values read Missing and Ahead of sequence instead of capitals.",
        route: "/estimates",
      },
      {
        kind: "changed",
        title: "Buttons and tags written one way",
        detail:
          "New Journal Entry, New Credit Memo, New Vendor Credit, Set Account and Set Category are now written like New invoice: New journal entry, Set account. Tags start with a capital letter: Sample, Needs coding, You, Matched by AI.",
        route: "/journal",
      },
      {
        kind: "fixed",
        title: "The guide names the buttons you see",
        detail:
          "System guide steps named buttons that are not on the screen. They now say Receive payment, Add user and New rate, and giving money back points to Refund in a payment's menu rather than to Credit Memos.",
        route: "/payments",
      },
    ],
  },
  {
    version: "2.18",
    date: "2026-10-17",
    headline: "Another ledger’s balances, typed in beside OneBook’s and kept by date.",
    changes: [
      {
        kind: "added",
        title: "Balance Comparison",
        detail:
          "A new report under Reports, beside the Trial Balance. Choose a date and name the other system, such as QuickBooks, then type its balance for each account as its own balance sheet prints it: commas, a dollar sign, brackets or a minus for negatives, and CR or DR all read. Every active account is listed, at nil if it was never posted to, and an account only the other system has can be added to the group it belongs in. The difference is OneBook less the other figure, and a row that differs is marked. Save keeps what was typed under that date, so a check at one date never replaces a check at another; opening a date with nothing saved says so and links to the nearest saved one. The heading names the date and the other system on screen and in every export, and the last line, debits less credits, is nil when the books balance. Staff save; viewers read.",
        route: "/reports/balance-comparison",
      },
    ],
  },
  {
    version: "2.17",
    date: "2026-10-17",
    headline: "One way to write a date, the company's own today, counts that agree, and dark mode finished.",
    changes: [
      {
        kind: "changed",
        title: "Every date reads 10/16/2026",
        detail:
          "Lists showed 2026-10-16, statements Aug 31, 2026 and report headings October 16, 2026, sometimes on one screen. Every screen, report heading, PDF and date picker now writes a date as month/day/year. Type a date into a picker the same way. Exports to CSV and Excel keep 2026-10-16, so a spreadsheet sorts them, and a monthly column still says Oct 2026.",
        route: "/reports",
      },
      {
        kind: "changed",
        title: "Times in 12-hour, on the company's clock",
        detail:
          "Change Log, Close Log, Reconciliations, Voided Entries, Audit History, Approvals, Users, Backups, bank feed syncs and a PDF's Generated line showed times such as 22:09, some in UTC and some in your computer's time zone. They now read 10:09 PM, in the time zone set in Company Settings.",
        route: "/settings/audit",
      },
      {
        kind: "fixed",
        title: "Every report agrees on what day it is",
        detail:
          "Some screens took today from UTC and others from your computer, so in the evening one report could say as of the 16th while the next said the 17th. Default dates, as-of lines, overdue marks, and the date a new journal entry or write-off is posted on now all use the company's today, in its own time zone.",
        route: "/reports",
      },
      {
        kind: "fixed",
        title: "Counts agree with what they count",
        detail:
          "A list of one said 1 records, and messages said bill(s), account(s) and rule(s). Every count now says 1 bill or 2 bills, and its verb agrees: 1 feed needs attention. The pager under a table now says which rows it is showing, 11–20 of 25, since the bar above it already counts the results.",
        route: "/bills",
      },
      {
        kind: "fixed",
        title: "Dark mode: the last light patches",
        detail:
          "The Accountant | Management switch and the filter pills on Chart of Accounts and Estimates follow the theme. Tables, cards and inputs take the same navy as the rest of the page instead of black under a navy header. Contra and the other purple tags are readable, and so is your email address at the top right.",
        route: "/accounts",
      },
    ],
  },
  {
    version: "2.16",
    date: "2026-10-17",
    headline: "Cash on hand is counted, and the count is dated.",
    changes: [
      {
        kind: "added",
        title: "Count cash",
        detail:
          "A cash-on-hand account now has Count cash, on its Chart of Accounts row and on the Balance Sheet’s bank panel. Enter the date and the amount counted; the dialog shows what the books hold on that date and the difference as you type. Record count posts the difference to 7510 Cash Over and Short, or to an account you choose, and never overwrites the balance; a count that agrees posts nothing but is still dated. The Chart of Accounts row says when the account was last counted, with the list of its counts, and the Balance Sheet line turns amber 90 days after the last count, or at once when cash holding a balance was never counted.",
        route: "/accounts",
      },
      {
        kind: "added",
        title: "7510 Cash Over and Short, and a Cash count approval policy",
        detail:
          "Every company has a new account, 7510 Cash Over and Short, unless that code was already in use. A count’s difference can be made to wait for approval with the new Cash count policy, which stays off until an administrator turns it on, as Stock Count’s does.",
        route: "/accounts",
      },
    ],
  },
  {
    version: "2.15",
    date: "2026-10-17",
    headline: "Plain words where the screens used the system's own names.",
    changes: [
      {
        kind: "changed",
        title: "An entry's source reads as a word",
        detail:
          "Journal Entries, the Journal report and its Source filter, Reconcile, the reconciliation report, the General Ledger and the dashboard's recent entries showed an entry's source as the system stores it, such as stock_count or opening_balance. They now show the same words as the rest of the books: Stock count, Opening, Journal, Bill payment.",
        route: "/journal",
      },
      {
        kind: "changed",
        title: "Time zones by name",
        detail:
          "The overview pages, the dashboard and the Accounting overview said America/New_York; they now say Eastern Time, Pacific Time and so on. Company Settings shows both, Eastern Time (America/New_York), so an administrator still sees the stored value.",
        route: "/dashboard",
      },
      {
        kind: "changed",
        title: "Change Log and Audit History say what changed in words",
        detail:
          "A change used to read like due_date: (empty) → 2026-10-20; lifecycle: new → dismissed, under a record called Work item state. Field names now read as words, Due date and Status, and every audited record has a name, such as Work queue item, Bank transaction or Product or service. In Audit History the filters say Record type and Record ID, actions read Created, Updated, Deleted, Posted and Voided, and Show update stamps is now Show last-edited fields.",
        route: "/reports/change-log",
      },
      {
        kind: "changed",
        title: "Clearer wording on settings and reports",
        detail:
          "Bank Transactions shows Test mode instead of sandbox for a test bank feed, and when direct bank feeds are not set up it says to ask your administrator rather than naming server settings. Permissions no longer prints each permission's internal key under its name; hover the name to see it. Work policy's Some rules are asleep is now Some dashboard alerts are off, and an approval SLA is a time limit for approvals. Opening Balances, the Feedback queue's Screenshot column, Products & Services (On the item, All uses), Customer Credit (Days sales outstanding), General Ledger Posting (Documents to ledger) and the Beancount export are reworded the same way; the Beancount page keeps its technical notes in a section you can open.",
        route: "/settings/permissions",
      },
    ],
  },
  {
    version: "2.14",
    date: "2026-10-17",
    headline: "US spelling throughout the screens.",
    changes: [
      {
        kind: "fixed",
        title: "US spelling on every screen",
        detail:
          "Words that were spelled the British way now use US spelling: Realizable and net realizable value on Inventory Review and Inventory Valuation, Canceled for a purchase order or fixed asset, Not categorized yet in the Bank Transactions filter, the aging report, summarized, recognized, behavior, and enroll and enrollment for multi-factor sign-in. Nothing else about these screens changes. Release notes already published keep their original wording.",
        route: "/reports/inventory-review",
      },
    ],
  },
  {
    version: "2.13",
    date: "2026-10-17",
    headline: "Tables and totals show money the same way on every screen: $1,234.56, and -$1,234.56 below zero.",
    changes: [
      {
        kind: "changed",
        title: "One way to write an amount in tables and totals",
        detail:
          "Amounts used to be written three ways depending on the screen: $14,610.00 on Invoices, 990.00 USD on Bills and Pay Bills, 3985.00 USD with no thousands separator on Purchase Orders, and 1,234.56 with no dollar sign on Reconcile, Journal Entries, the General Ledger, the statements and the aging reports, where a negative read -2,400.00. Tables, totals and the figures at the top of a screen now write $1,234.56, and -$1,234.56 for a negative. The figures themselves are unchanged. Chart of Accounts still puts a balance the wrong way round for its account in parentheses, in red, because there the parentheses carry a meaning. CSV exports keep plain numbers, so a spreadsheet reads them as numbers.",
        route: "/bills",
      },
    ],
  },
  {
    version: "2.12",
    date: "2026-10-17",
    headline: "A reconciliation that has changed since it was signed off says so, and a transfer is checked on both statements.",
    changes: [
      {
        kind: "changed",
        title: "Reconciliations that no longer agree catch more than voids",
        detail:
          "The Exception Report’s Reconciliations that no longer agree listed only entries ticked on a signed-off reconciliation and voided afterwards. It now also lists an entry reversed after it was ticked, an entry posted after sign-off but dated inside the signed-off period, and a reconciliation whose saved ending no longer equals its beginning plus its ticked lines, each in its own sentence, such as “JE-000123 was reversed by JE-000130.” The No longer agrees badge on Reconcile and on the Balance Sheet names the same reconciliations. Nothing is blocked: reversing and voiding work as before.",
        route: "/reports/exceptions",
      },
      {
        kind: "added",
        title: "Transfers cleared on one side only",
        detail:
          "A transfer between two bank accounts that cleared on one statement but not on the other, more than 30 days on, is now listed in the Exception Report, its thirteenth check, with the account most likely to have received the money instead. It is listed only once the other account’s statements have been reconciled through the transfer’s date; until then it is counted as not yet checkable. A transfer already put right by a later entry is counted as corrected, naming that entry, and nothing offers to reverse it.",
        route: "/reports/exceptions",
      },
    ],
  },
  {
    version: "2.11",
    date: "2026-10-16",
    headline: "A statement imported out of balance stays in sight until a reconciliation settles it.",
    changes: [
      {
        kind: "added",
        title: "A statement imported out of balance is shown where it matters",
        detail:
          "When an admin imports a statement that does not add up, giving a reason, Bank Transactions’ Statement imports now tags it Imported out of balance and says how much it was out by, who imported it, when, and the reason they gave. A reconciliation in progress whose period holds it says so above its lines, and completing that reconciliation settles it; the report of the reconciliation that settled it says so as well. Until then the Exception Report lists it under Statements imported out of balance, its twelfth check, with the export carrying the same facts.",
        route: "/reports/exceptions",
      },
      {
        kind: "changed",
        title: "A CSV with no balances opens at the last reconciliation’s closing",
        detail:
          "Import statement now opens a CSV that prints no running balance at the closing of the account’s last completed reconciliation, when every line is dated after it, as a PDF already did. Its closing is still typed, and that is what proves it. A statement whose opening is said to be that closing is checked against it as it is imported.",
        route: "/banking",
      },
      {
        kind: "fixed",
        title: "The Exception Report’s today is the company’s today",
        detail:
          "The Exception Report read today’s date from the server’s clock, so late in the day in the Americas it took tomorrow’s date. It now reads the date in the company’s time zone.",
        route: "/reports/exceptions",
      },
    ],
  },
  {
    version: "2.10",
    date: "2026-10-16",
    headline: "An item that comes back to a work list can be worked on again.",
    changes: [
      {
        kind: "fixed",
        title: "An item that came back to a work list can be worked on again",
        detail:
          "On the Accounting, Sales, Purchases, Inventory and Banking overview pages, an item that had left its work list and then came back — a bank line unmatched again, a bill overdue again, a check failing again — refused every action with “This item is already resolved; its exception has cleared.” It now starts afresh, with no owner or due date from before: Acknowledge, Start work, Assign to…, Set a due date… and Dismiss… all work on it again.",
        route: "/banking/overview",
      },
    ],
  },
  {
    version: "2.09",
    date: "2026-10-16",
    headline: "What you set on a work list stays set when you open another page, and the time a page was worked out reads in the company’s time zone.",
    changes: [
      {
        kind: "fixed",
        title: "A dismissal, owner or due date is kept when you open another overview page",
        detail:
          "Opening one of the Accounting, Sales, Purchases, Inventory and Banking overview pages cleared what had been set on the other pages’ work lists. A possible duplicate charge dismissed in the Banking overview came back once Sales had been opened, and an item’s owner, due date or in progress tag was lost the same way. Each page now clears only its own items that have gone, so a dismissal stays until you put the item back.",
        route: "/banking/overview",
      },
      {
        kind: "fixed",
        title: "“Computed at” is in the company’s time zone",
        detail:
          "The time an overview page’s figures were worked out is now shown in the company’s time zone, as the “As of” date is. Before, it was printed once in the server’s time and again in the browser’s, so the two disagreed and the page was drawn a second time as it loaded.",
        route: "/banking/overview",
      },
    ],
  },
  {
    version: "2.08",
    date: "2026-10-16",
    headline: "A charge that looks taken twice is put in front of you to check, never removed for you.",
    changes: [
      {
        kind: "added",
        title: "Possible duplicate charges in the Banking overview",
        detail:
          "Two charges to the same payee, for the same amount, within 30 days of each other, now appear in the Banking overview's work list under Possible duplicates — for example “Charged twice in 15 days: POS DEBIT SHOPMART #1234”, with the amount, the account and both dates; hover a line cut to fit to read it whole. The payee is read past the card and web wording a bank adds, so “SHOPMART.COM 8004” and “POS DEBIT SHOPMART #1234” are one payee. Rent, subscriptions and other payments that come at a steady rhythm are left alone unless one breaks it, such as rent paid twice in one month. A charge whose description reads differently from the payee’s other lines is marked so and comes first. Review opens the entry; void it yourself if it is a real duplicate. Dismiss asks for a reason, and the pair is not offered again. A line already on a completed reconciliation is never the one offered for review. The last 12 months are checked.",
        route: "/banking/overview",
      },
      {
        kind: "fixed",
        title: "Dismiss, Assign and due dates work again in the work lists",
        detail:
          "On the Accounting, Sales, Purchases, Inventory and Banking overview pages, dismissing an item, assigning it or setting a due date failed with a server error. They work again.",
        route: "/banking/overview",
      },
      {
        kind: "fixed",
        title: "Work lists show what each item is on a phone",
        detail:
          "On a phone, the work lists of the overview pages left an item's title and reason no room at all: a row showed its priority, owner, amount and button with no words. The title and reason now take a line of their own above the rest, and wrap rather than being cut. On a wider screen a line still keeps to one row; hover it to read it whole.",
        route: "/banking/overview",
      },
    ],
  },
  {
    version: "2.07",
    date: "2026-10-15",
    headline: "A CSV month no longer stops a run where its last rows print no balance, and every statement goes in through its proof.",
    changes: [
      {
        kind: "fixed",
        title: "A CSV whose last rows print no balance closes where those lines take it",
        detail:
          "A CSV statement, or one month of a CSV in From statement files, whose last rows carry no running balance now closes at its last balance plus the lines after it, as a PDF already did. Before, it read as having no closing balance: Import statement asked for the closing to be typed, and a run of months stopped at that month.",
        route: "/banking/reconcile/from-files",
      },
      {
        kind: "fixed",
        title: "Every statement goes in through its proof",
        detail:
          "The older import, which took a statement without checking that it adds up, can no longer be called directly. Import statement and From statement files already went through the one that proves the statement first, so nothing on the screen changes.",
        route: "/banking",
      },
    ],
  },
  {
    version: "2.06",
    date: "2026-10-15",
    headline: "A clearing account that should have emptied says what it still holds, and how long it has been left.",
    changes: [
      {
        kind: "changed",
        title: "Money received but not yet banked is now Clearing accounts that have not emptied",
        detail:
          "The Exception Report checks every account marked as a clearing account, not only one named Undeposited Funds or coded 1210. Each one that still holds a balance says what is in it — “$1,750.00 across 14 receipts, oldest Nov 19, 2025” — and when it last moved — “No movement for 245 days, since Nov 28, 2025” — both counted to the report’s end date. An account with no movement for more than 60 days, or with an item more than 90 days old, is tagged Left standing and listed first. The oldest items are found first in, first out: each amount out clears the oldest amount in that is still open. Before, the check counted every line the account ever had and gave its first date, so the count and the date it shows are different from before. The export carries the same sentences.",
        route: "/reports/exceptions",
      },
      {
        kind: "added",
        title: "Mark a clearing account in the chart",
        detail:
          "A current asset or a current liability can be marked Clearing account on its form in the Chart of Accounts — Undeposited Funds, payroll clearing, a suspense account — and the setup list tags it Clearing. Undeposited Funds and Transfer Clearing are marked already. Any other type is refused: “Only a current asset or a current liability can be a clearing account.”",
        route: "/accounts",
      },
    ],
  },
  {
    version: "2.05",
    date: "2026-10-15",
    headline: "Every bank account says how far it has been agreed to a statement, and what has happened since.",
    changes: [
      {
        kind: "added",
        title: "Bank accounts under the Balance Sheet",
        detail:
          "Under the Balance Sheet, a Bank accounts panel gives each bank account one line: “Agreed to Sep 30, 2026 at $12,000.00 · 5 entries since, $830.00 not on a statement”, “Agreed to Sep 30, 2026 at $12,000.00 · nothing since”, or “Never reconciled · 40 entries, $3,100.00 not on a statement”. It is green while the last statement agreed is up to 60 days before the sheet’s date, amber after 60 days, red after 180, and red for an account never reconciled; the age is measured to the sheet’s date, so a sheet for an earlier date reads as the account stood then. The account’s name opens Reconcile on it. The panel is not printed or exported.",
        route: "/reports?report=balance",
      },
      {
        kind: "changed",
        title: "The below-zero note is part of the account’s line",
        detail:
          "The 2.00 note for a bank account below zero is now in the panel: the account’s line ends “· below zero at [date]”, and when entries look like the account’s own balance posted as payments, the line under it says how many. The printed Balance Sheet no longer carries the note.",
        route: "/reports?report=balance",
      },
      {
        kind: "added",
        title: "Reconcile says where the chosen account stands",
        detail:
          "Above the reconciliations, a card gives the chosen account’s line, in the same words and colours as the Balance Sheet, or “Reconciled to Sep 30, 2026; nothing new since.” An account never reconciled no longer shows a bare “No data”: “[Account] has never been reconciled. 40 entries, $3,100.00, are waiting on a statement. Start with the oldest statement you have.”, with New reconciliation and From statement files under it.",
        route: "/banking/reconcile",
      },
      {
        kind: "added",
        title: "A reconciliation that no longer agrees is said",
        detail:
          "When an entry ticked on a completed reconciliation is voided afterwards, the account’s line adds, in red, “No longer agrees: 2 entries ticked on the Aug 31, 2026 reconciliation were voided ($150.00)” — on the Balance Sheet, on Reconcile, and in Exceptions’ new check, Reconciliations that no longer agree. Exceptions now runs 11 checks, and its Bank accounts not agreed to a statement rows say how many entries, and how much, have gone in since.",
        route: "/reports/exceptions",
      },
      {
        kind: "changed",
        title: "Reconcile history shows the closing and what has happened since",
        detail:
          "Last reconciled now gives the closing balance under the date, marked (brought forward) when it was; From and To are one column, First – last; and a new Since column gives how many entries, and how much, have gone in since the last closing.",
        route: "/banking/reconcile/history",
      },
      {
        kind: "fixed",
        title: "Unreconciled bank activity leaves out Cash on Hand",
        detail:
          "The dashboard’s Unreconciled bank activity counted Cash on Hand entries, which no bank statement holds. It now counts bank accounts only, so for a company with cash on hand entries the figure is lower than before, by those entries.",
        route: "/dashboard",
      },
    ],
  },
  {
    version: "2.04",
    date: "2026-10-14",
    headline:
      "A statement must add up before it is imported, and repeated lines are counted, kept and said.",
    changes: [
      {
        kind: "changed",
        title: "A statement must add up before it is imported",
        detail:
          "Import statement now proves every statement — PDF, CSV, OFX, QFX, QBO or QIF — against the balances it prints: its opening balance plus its lines must come to its closing balance, to the cent. When it does, the dialog says so, with where the opening came from — “Opening $1,000.00 (printed) + 42 lines −$250.00 = $750.00, the closing balance the statement prints ✓” — and Import 42 lines is one click, as before. When it does not, it says how much it is out by and what the lines come to, then names what to look at: for a CSV with a balance column, the line its balance jumps after; when exactly one line is the amount it is out by, that line. The button is disabled and the dialog reads “Import is blocked until the statement adds up.” The same rule holds when a statement is imported into a reconciliation and when one is attached to it, and OneBook checks it again when the lines arrive.",
        route: "/banking",
      },
      {
        kind: "added",
        title: "Fix a misread line, or type a missing balance, in the dialog",
        detail:
          "Every line in the dialog has a Not a transaction tick: a ticked line is struck through, left out of the count and not imported, so a line the PDF reader took for a payment no longer stops the statement adding up. When the file prints no balance, OneBook takes one only when it is sure: the opening from the last completed reconciliation’s closing when the statement starts the day after it, and the closing from a CSV’s balance column or an OFX ledger balance. Otherwise type the figure printed on the statement into Opening balance printed on the statement or Closing balance printed on the statement. When the last reconciliation’s closing may be the opening but the statement’s first day is not known, Use $X (the closing of the reconciliation to [date]) takes it. A balance is never taken from the books, which would agree with the books whatever the bank said.",
        route: "/banking",
      },
      {
        kind: "added",
        title: "An administrator can import anyway, with a reason that is kept",
        detail:
          "When a statement does not add up, an administrator sees Import anyway…, which asks for a reason and will not go on without one. The reason and the amount the statement was out by are kept with the import and in the audit log. Everyone else reads “An administrator can import it anyway, with a reason.” A statement missing its opening or closing balance cannot be imported anyway: type the balance instead. A statement that does not add up is never attached to a reconciliation, by anyone: “Attaching is blocked until the statement adds up.”",
        route: "/banking",
      },
      {
        kind: "added",
        title: "OFX and QIF balances are read",
        detail:
          "An OFX, QFX or QBO file’s ledger balance closes the statement when it is as of the file’s last day; one as of a later day is not used, and the closing is typed instead. The file’s first and last days are read too, so the last reconciliation’s closing is taken as the opening when the file starts the day after it. A QIF’s Opening Balance record is now the statement’s opening, no longer imported as a line.",
        route: "/banking",
      },
      {
        kind: "changed",
        title: "Repeated identical lines are counted, kept, and said",
        detail:
          "Two identical lines on one statement — two payroll payments of the same amount on the same day — are two payments, and both are kept, as before. The dialog now says so for each set: “3 identical lines on Mar 31, 2026 (−412.30): 1 already in Bank Transactions, 2 will be imported.” Importing the same file again imports none of them. After the import, the message says how many lines were imported, how many were already here from this statement, how many were skipped as already in Bank Transactions from another source, and how many repeated lines were kept, each only when it is not zero.",
        route: "/banking",
      },
      {
        kind: "added",
        title: "Lines already in Bank Transactions from another source are skipped",
        detail:
          "A line of the file that is not yet in Bank Transactions, on a day and for an amount that a line already there from another source has — one made from the books, from a bank feed, or from another file — is listed under “Already in Bank Transactions from another source (the books, a bank feed or another file)” and skipped, so it does not arrive twice. Tick one to import it as well. Two such lines in the file and one already there mark one. A skipped line still counts toward the statement adding up.",
        route: "/banking",
      },
      {
        kind: "fixed",
        title: "Two lines with the same bank id are both kept",
        detail:
          "An OFX, QFX or QBO file that gave two of its lines the same transaction id kept only one of them. Both are now imported, counted as repeated lines, and importing the file again imports neither.",
        route: "/banking",
      },
      {
        kind: "changed",
        title: "A run of statement files stops at a statement that does not add up",
        detail:
          "Reconcile › From statement files proves each statement as it reads it, and shows the proof under what was read. A statement that does not add up stops the run there: the statements before it still run and can be signed off, it reads “Out by $6.44 — import this statement on its own to correct it.”, and those after it wait behind it. Import it on its own, where a misread line can be ticked Not a transaction, then run the rest.",
        route: "/banking/reconcile/from-files",
      },
    ],
  },
  {
    version: "2.03",
    date: "2026-10-14",
    headline:
      "Reconcile brings an account’s history forward when the books match the statement, explains the difference in parts, and holds back lines a PDF may have misread.",
    changes: [
      {
        kind: "added",
        title: "Bring the history forward from inside a reconciliation",
        detail:
          "On an account that has never been reconciled, a reconciliation that begins at a different figure from its statement’s opening balance now looks at the books up to the day before the statement. When they add up to exactly that opening, it says so and offers Bring the history forward. It asks first, saying how many entries will be marked reconciled, then signs them off in one brought-forward reconciliation and starts this one at the statement’s opening. Nothing is posted to the books. When the books do not match, it says what they read on that day, what the statement opens at, and how much they are out by; an account that already has a completed reconciliation is told so. The offer needs the statement file kept with the reconciliation, which names the statement’s period.",
        route: "/banking/reconcile",
      },
      {
        kind: "added",
        title: "Reconcile history",
        detail:
          "A new page, linked from Reconcile, lists every bank account with its lines not reconciled, the first and last of their dates, when it was last reconciled and its state, with any reconciliation in progress. Choose an account never reconciled and fill in Statement balance on [date] = [amount] from one of its statements: the page reads the books on that date as you go. When they match, it shows Books on [date] read [amount] ✓ and Bring forward N entries, which asks first and posts nothing. When they do not, it says how much they are out by. A date after today cannot be chosen. An account already reconciled reads Reconciled up to [date], and a reconciliation in progress that ends on or before the date must be finished or discarded first. Viewers see the page, but not the button.",
        route: "/banking/reconcile/history",
      },
      {
        kind: "added",
        title: "Discard a reconciliation in progress",
        detail:
          "Discard this reconciliation asks for a reason, removes the reconciliation, its ticks and the statement lines kept with it, and returns to Reconcile, so a reconciliation started on the wrong footing can be started again. The statement file and its bank lines stay, and any entries added to the books from it stay in the books. The reason is kept in the audit log. A reconciliation that posted an adjustment cannot be discarded.",
        route: "/banking/reconcile",
      },
      {
        kind: "changed",
        title: "The difference, explained in parts",
        detail:
          "“Unexplained difference” is replaced by the difference in its parts: Opening, when the reconciliation begins at a different figure from the statement’s opening; On the statement, not in the books; Ticked here, not on the statement; and Left to explain. A part with no lines in it is left out. When exactly one line is the size of what is left, the reconciliation names it and says to check that one first.",
        route: "/banking/reconcile",
      },
      {
        kind: "added",
        title: "Set a misread statement line aside as Not a transaction",
        detail:
          "On a reconciliation in progress, a statement line the books do not have can be marked Not a transaction — a line the PDF reader took for a payment when it was not one. It is left out of Add missing lines and out of the difference, and Restore brings it back. Its line stays in Bank Transactions, and the message says so: exclude it there if it is not real. A line paired with the books cannot be set aside.",
        route: "/banking/reconcile",
      },
      {
        kind: "changed",
        title: "Add missing lines holds back extra lines and likely duplicates",
        detail:
          "When the statement already balances without the lines the books do not have — its opening plus the paired lines comes to its closing balance — those lines are marked Extra and held back, since they are likely not transactions. When the statement does not add up and exactly one of those lines is the amount it is out by, that line alone is marked Extra, so a real fee missing from the books beside a misread line is still offered by Add all. A line whose amount the books already hold, with the same check number or within 5 days, is held back too, naming the entry it looks like. Add all adds only the rest. Each held-back line has Add anyway, which posts that line alone: two identical lines on one day can both be real.",
        route: "/banking/reconcile",
      },
      {
        kind: "fixed",
        title: "A check image is no longer read as a payment",
        detail:
          "On a PDF statement whose check images carry a small caption and a table of their own, a check already read could be read a second time as a payment, described by two check numbers. The images are now skipped to their end. A PDF whose opening balance plus its lines does not come to its closing balance now says a line may be missing, or one may have been read that is not a transaction.",
        route: "/banking",
      },
      {
        kind: "changed",
        title: "The import dialog says which files are read exactly",
        detail:
          "Import statement now says: “A bank download (CSV, QFX or OFX) is read exactly. A PDF is read from its text, and a check image or a summary table can be misread.” It says so wherever the dialog opens, in Bank Transactions and in a reconciliation.",
        route: "/banking",
      },
    ],
  },
  {
    version: "2.02",
    date: "2026-10-13",
    headline:
      "Estimates: promise a customer a price, print it, and turn it into an invoice when they accept.",
    changes: [
      {
        kind: "added",
        title: "Estimates, under Sales",
        detail:
          "Sales › Estimates lists every estimate with its number, date, customer, Valid until, total, state, and the invoice made from it. The pills narrow the list to Open, Expired, Declined or Converted, each with its count, and the search finds a number or a customer. New estimate, here or under New › Estimate, opens the form: choose a customer or add one, then the estimate date and Valid until, which starts 30 days later. The lines work exactly as on an invoice — item, description, quantity, unit price, income account and tax code — and choosing an item fills in its price and tax. Subtotal, Sales tax and Total add up as you type, and Note printed at the foot is optional. Save gives a new estimate its number, from EST-000001. An estimate is not in the books: nothing posts for it.",
        route: "/estimates",
      },
      {
        kind: "added",
        title: "Open, Expired, Declined and Converted",
        detail:
          "An estimate starts Open, and reads Expired from the day after its Valid until date, in the company’s time zone. An expired estimate can still be edited, or turned into an invoice after a question. Mark declined when the customer says no, and Reopen if they change their mind. Once an invoice is made from it, it reads Converted and is locked: it can be viewed and printed, but not edited, declined or deleted. An estimate that has never had an invoice made from it can be deleted; one whose invoice was later voided cannot, and is marked declined instead. A declined estimate is reopened before it can be turned into an invoice.",
        route: "/estimates",
      },
      {
        kind: "added",
        title: "Turn an estimate into an invoice",
        detail:
          "Turn into an invoice, on the list or in the form, opens New invoice on the Invoices screen with the estimate’s customer and lines filled in, under From estimate EST-000001. The due date follows the customer’s terms as usual, and each line keeps the tax code the estimate gave it. Change anything you need, then Save draft: the draft is linked to the estimate, which becomes Converted. Check the draft over, then issue it as usual — only the invoice posts. Cancel changes nothing. If that invoice is voided later, the estimate reads Open again. An invoice made from an estimate says so in its detail, with a link to Estimates.",
        route: "/invoices",
      },
      {
        kind: "added",
        title: "Estimates print as PDF",
        detail:
          "Download PDF prints an estimate on the invoice’s layout: Estimate EST-000001 with its estimate date and Valid until, the lines, then Subtotal, Sales tax and Total. Nothing is owed on an estimate, so there is no Paid or Balance due. Your note follows, then always “This is a quotation, not an invoice. Nothing is owed on it.” The file is named Estimate, the number and the customer’s name.",
        route: "/estimates",
      },
    ],
  },
  {
    version: "2.01",
    date: "2026-10-12",
    headline: "Dark mode is dark from the first moment for anyone whose theme follows their computer.",
    changes: [
      {
        kind: "fixed",
        title: "The Accountant / Management switch on reports is dark in dark mode",
        detail:
          "With the theme set to Match my system on a computer in dark mode, the switch at the top of every report stayed light on a dark page. It now follows the theme like everything around it.",
        route: "/reports/general-ledger",
      },
      {
        kind: "fixed",
        title: "No light flash while a page loads in dark mode",
        detail:
          "With Match my system on a computer in dark mode, a page used to arrive with a white background and light tables and buttons, and turn dark a moment later. It now arrives dark. The first page a browser opens after this release can still turn once; every page after it arrives dark. Choosing Dark or Light yourself worked before and is unchanged.",
      },
    ],
  },
  {
    version: "2.00",
    date: "2026-10-12",
    headline:
      "Reconcile spots a statement’s balance posted as payments and a bank account below zero, and removes such a run safely in one step.",
    changes: [
      {
        kind: "added",
        title: "Reconcile warns when a statement’s balance was posted as payments",
        detail:
          "Above the reconciliations, an amber card appears for the chosen account when a run of entries for one payee lands exactly on what the account itself comes to on each date — a statement’s Balance column read as amounts. Real payments do not track the balance of the account they are paid from. The card names the payee, says how many of its entries agree and what they move together, and Show me the workings lists each one beside what the account came to that day with the group taken out, and the difference. Click a date to see its entry.",
        route: "/banking/reconcile",
      },
      {
        kind: "added",
        title: "Remove these entries, all or none",
        detail:
          "Remove these N entries turns into Confirm — remove all N and asks for a reason. Each entry goes the OneBook way: one posted by hand or loaded from another program is reversed on its own date, and one coded from Bank Transactions is voided and its bank line deleted. Nothing is deleted from the ledger, the reason is recorded on each reversing entry and in the audit log, and either the whole group goes or none of it. An entry ticked on a completed reconciliation, dated in a closed period, already reversed, or belonging to a document such as an invoice, bill or payment cannot be removed here: the card lists each one with what to do instead, such as voiding the document. Needs the Post manual journals permission.",
        route: "/banking/reconcile",
      },
      {
        kind: "added",
        title: "Reconcile warns when a bank account reads below zero",
        detail:
          "A second amber card appears when the chosen account reads below zero today, or has dropped below zero since the last statement you agreed. It gives the figure that statement closed at, the lowest point since and the balance today, then the largest payments not yet on a statement, each opening its entry. An account nobody has reconciled is flagged only while it is below zero now.",
        route: "/banking/reconcile",
      },
      {
        kind: "changed",
        title: "Reconcile keeps the chosen account in the address",
        detail:
          "Choosing an account adds it to the address, so a reload, a bookmark or a link from the Exception Report or the Balance Sheet opens the same account.",
        route: "/banking/reconcile",
      },
      {
        kind: "added",
        title: "Two new checks in the Exception Report",
        detail:
          "Entries that look like a statement balance, and Bank accounts below zero since their last statement, across every bank and cash account. Each row opens Reconcile on that account. The report now runs ten checks.",
        route: "/reports/exceptions",
      },
      {
        kind: "added",
        title: "The Balance Sheet notes a bank account below zero",
        detail:
          "When a bank account reads below zero on the report’s date, an amber note under the Balance Sheet says so and links to Reconcile for that account. When some of its entries look like the account’s own balance posted as payments, the note says how many.",
        route: "/reports?report=balance",
      },
    ],
  },
  {
    version: "1.99",
    date: "2026-10-12",
    headline: "Every page arrives at a fraction of its former size: the styling it carried now comes from one file the browser keeps.",
    changes: [
      {
        kind: "changed",
        title: "Pages load lighter",
        detail:
          "Each page used to carry 330 to 440 KB of styling for its buttons, tables, menus and forms, built again on the server for every request and sent inside the page. That styling now comes from one file the browser downloads once and keeps, so Invoices arrives at 265 KB instead of 649 KB, and Chart of Accounts at 163 KB instead of 580 KB. The first visit after this release downloads that file once. Screens look the same in light and dark.",
      },
      {
        kind: "fixed",
        title: "Two small spacing corrections",
        detail:
          "On Bank rules, the labels above Funding pairs post to and Pair within are the smaller caption size they were drawn with. On the Accounting overview, the notice about rules that cannot run yet no longer touches the message above it.",
        route: "/banking/rules",
      },
    ],
  },
  {
    version: "1.97",
    date: "2026-10-10",
    headline: "Chart of Accounts shows every account’s balance, and a balance opens the entries behind it.",
    changes: [
      {
        kind: "changed",
        title: "Chart of Accounts is one list, with a balance on every account",
        detail:
          "The ten separate tables are now one list in fourteen groups, in statement order: Bank and cash, Receivables, Inventory, Other current assets, Long-term assets, Credit cards, Payables, Other current liabilities, Long-term liabilities, Equity, Income, Cost of sales, Expenses and Other expenses. A group’s heading stays at the top of the screen while you scroll through it, with its number of accounts on the right. Each account shows a coloured dot for assets, liabilities, equity, income or expenses, its code and name, its currency and its balance at the As of date. Balance sheet accounts show what they hold on that date. Income and expense accounts show the year to date, from the start of the fiscal year, and their groups say so. A balance the wrong way round for its account is in parentheses, in red. An inactive account appears only while it still holds a balance, marked Inactive.",
        route: "/accounts",
      },
      {
        kind: "added",
        title: "Click a balance to see the entries behind it",
        detail:
          "Click an account’s name, or its balance, and the same panel opens as on the financial statements: every posted line over the dates that balance covers, the account on the other side, a running balance, and a check that the lines add up to the figure you clicked. Click a line to see the whole transaction: its document, both sides of the entry, and Open in Journal. A zero balance is not a link; the account’s name still opens the list, which is empty when nothing was posted in those dates.",
        route: "/accounts",
      },
      {
        kind: "added",
        title: "Type pills, search and the As of date",
        detail:
          "All, Assets, Liabilities, Equity, Income and Expenses narrow the list, each with the number of accounts it holds; the numbers follow the search. Income takes in other income, and Expenses takes in cost of sales and other expenses. The search finds a code or a name and keeps a sub-account’s parent in view. As of starts at today in the company’s time zone; change it and every balance is read again for that date, and the line under the title says how many accounts carry a balance on it.",
        route: "/accounts",
      },
      {
        kind: "changed",
        title: "Setup holds the type, cash flow and status columns",
        detail:
          "Switch from Balances to Setup at the top right for the same list with Type, Cash flow and Status, the cash flow role filter, and the edit and deactivate buttons. The address remembers the view, so a reload or a shared link opens the same one. Classify and New account stay where they were.",
        route: "/accounts?view=setup",
      },
      {
        kind: "fixed",
        title: "The entries panel counts one line as “1 line”",
        detail: "Under the entries behind a figure, a single entry used to read “1 lines”.",
      },
      {
        kind: "fixed",
        title: "The entries behind an income or expense figure start the year at zero",
        detail:
          "Opening the entries behind an income, cost of sales or expense figure used to start the running balance with everything the account had taken in earlier years. It now starts at zero at the beginning of the fiscal year, or at the year to date before a later start date such as a month’s column, so the balance runs within the fiscal year. A zero opening no longer reads −$0.00.",
        route: "/reports",
      },
    ],
  },
  {
    version: "1.96",
    date: "2026-10-10",
    headline: "Stock Count: count what is on the shelves and correct the books to it in one entry.",
    changes: [
      {
        kind: "added",
        title: "Stock Count",
        detail:
          "In the sidebar under Inventory & Assets, and as a card in the Report Center. New count starts a count dated today and copies the previous count’s lines, so a recount begins from the last sheet. Type the lines in, or use Paste a count sheet: one line each, name, quantity and cost, and Sells for if you like. A line that cannot be read stays in the box with its line number so you can correct it and read it again. Save draft keeps the count without touching the books.",
        route: "/inventory/stock-count",
      },
      {
        kind: "added",
        title: "Counted at cost, On the books and Difference",
        detail:
          "Each count shows three figures: Counted at cost, what the sheet comes to; On the books, what the inventory accounts hold on the count date; and the Difference between them. Change the As of date and On the books is read again for that day.",
        route: "/inventory/stock-count",
      },
      {
        kind: "added",
        title: "Adjust inventory by …",
        detail:
          "When there is a difference, Adjust inventory by … opens a dialog with the three figures, the Inventory account and the Offset account, and the entry it will post. It writes one adjusting entry against an Inventory Adjustment or write-down cost-of-sales account, and the figures are frozen on the count; a posted count is read-only and links to its entry. Posting follows the inventory-adjustment approval policy: above the limit the count is Sent for approval and posts when a second person approves it, against the books as they stand then. Companies that track items adjust item by item instead, on Products & Services. A count that agrees with the books cannot be posted.",
        route: "/approvals",
      },
      {
        kind: "changed",
        title: "Purchases and Inventory counts these entries as count adjustments",
        detail:
          "An entry posted from a Stock Count appears in the Count adjustment column of the report, not under Bought net of returns.",
        route: "/reports/purchases-inventory",
      },
    ],
  },
  {
    version: "1.95",
    date: "2026-10-09",
    headline:
      "Three new reports, a 13 Week Cash Forecast that starts from the cash you have, and a full-year budget grid.",
    changes: [
      {
        kind: "added",
        title: "Financial Ratios",
        detail:
          "In the Report Center under Analysis. Fifteen ratios for liquidity, leverage and margin, worked out from the Balance Sheet and the Profit and Loss, each next to the same dates a year earlier with a Change column. Under them, The figures behind them lists the totals every ratio was divided from, so you can check any one by hand. A ratio that cannot be worked out, such as one divided by zero, is left blank rather than shown as zero.",
        route: "/reports/financial-ratios",
      },
      {
        kind: "added",
        title: "Purchases and Inventory",
        detail:
          "In the Report Center under Inventory & Tax. A table by year: Opening stock plus Bought net of returns plus Count adjustment, less Cost of sales, comes to Closing stock, and the report says if a year is off. Below it, Who it was bought from, with each supplier’s share, and Month by month. Stock brought in on an opening-balance entry is not counted as bought.",
        route: "/reports/purchases-inventory",
      },
      {
        kind: "added",
        title: "Sales Tax Liability",
        detail:
          "In the Report Center under Inventory & Tax. What was collected, what was paid over and what is still owed, month by month, quarter by quarter or year by year (Monthly, Quarterly, Yearly). It is read from the entries themselves, and a proof line under the table says whether the amount owed agrees with the sales tax accounts. When something is owed, Record a payment opens the same payment dialog as the Sales Tax Center, and the report refreshes when you save. The Sales Tax Center now links to this report.",
        route: "/reports/sales-tax-liability",
      },
      {
        kind: "changed",
        title: "13 Week Cash Forecast replaces the Cash Flow Forecast",
        detail:
          "Same place in the Report Center, under Business Overview. The forecast now starts from the cash in the bank accounts today, where it used to start from zero, so its running figure reads differently from before. It also counts recurring templates that are due inside the thirteen weeks, and notes any template that is behind schedule. A switch chooses how customers and suppliers are expected to settle: By due date, or As they usually pay, which uses how late each one has paid in the past.",
        route: "/reports/cash-flow-forecast",
      },
      {
        kind: "changed",
        title: "Budget vs Actual: % of Budget, month by month, and a full-year grid",
        detail:
          "The report gains a % of Budget column (a dash for an account with no budget) and a Month by month table under the statement. Manage budget now opens the whole fiscal year as one grid instead of one month at a time. Type a figure in the Year column and it is spread evenly over the twelve months. Start from last year’s actuals or Start from this year’s actuals fills the grid from the books, with an Uplift percent added on top. Nothing is saved until you press Save, which writes only the months you changed.",
        route: "/reports?report=budget",
      },
    ],
  },
  {
    version: "1.94",
    date: "2026-10-09",
    headline: "Ten more reports from the client's mockup, and Beancount in the sidebar.",
    changes: [
      {
        kind: "added",
        title: "Open Invoices, Customer Balances and Sales by Customer",
        detail:
          "In the Report Center under Receivables. Open Invoices lists every invoice still open on a date, with how long it is past due; Customer Balances nets each customer's credits. Both end with the A/R Aging total and say whether it agrees with the receivables account. Sales by Customer adds up a period's income by customer; income that no invoice, credit memo or customer payment stands behind is on a line of its own, so the total is Income on the Profit and Loss.",
        route: "/reports/open-invoices",
      },
      {
        kind: "added",
        title: "Unpaid Bills, Vendor Balances and Expenses by Vendor",
        detail:
          "In the Report Center under Payables, the same three for what is owed: Unpaid Bills, Vendor Balances held to the payables account, and Expenses by Vendor, which adds up to cost of sales, expenses and other expenses on the Profit and Loss.",
        route: "/reports/unpaid-bills",
      },
      {
        kind: "added",
        title: "Reconciliation Report",
        detail:
          "Every bank reconciliation that was signed off, and whether it still agrees with the books. A reconciliation stops agreeing when an entry it ticked is voided; the report says by how much, and which entries.",
        route: "/reports/reconciliations",
      },
      {
        kind: "added",
        title: "Change Log and Month-End Close Log",
        detail:
          "The Change Log lists what changed in the books, when and by whom, for anybody whose role may read the audit log. The Month-End Close Log lists every close and reopen of a fiscal year's months, with the reason given at the time.",
        route: "/reports/change-log",
      },
      {
        kind: "added",
        title: "Voided and Reversed Entries",
        detail:
          "Every entry voided or reversed in a period, dated by when it happened, or by its entry date where the time of the void was never recorded. OneBook never deletes a posted entry, so there is nothing to put back: to record the transaction again, post it as a new entry.",
        route: "/reports/voided-entries",
      },
      {
        kind: "changed",
        title: "Beancount is in the sidebar",
        detail: "Beancount moved from the Report Center to the sidebar, last under Accounting. Old links still open it.",
        route: "/accounting/beancount",
      },
    ],
  },
  {
    version: "1.93",
    date: "2026-10-08",
    headline: "An invoice's or payment's details open in one request instead of several.",
    changes: [
      {
        kind: "changed",
        title: "Invoice and payment details open sooner",
        detail:
          "View lines on an invoice used to make three requests one after another — its lines, its payments, its change history — and a payment's details two. Each now opens with a single request, so the wait is one trip to the server instead of three or two. The Feedback queue refreshes the same way after a report is moved. What each window shows is unchanged.",
        route: "/invoices",
      },
    ],
  },
  {
    version: "1.92",
    date: "2026-10-08",
    headline: "Bank Transactions shows its lines sooner, and says when it is still loading.",
    changes: [
      {
        kind: "fixed",
        title: "Bank Transactions no longer says it has no lines while they are loading",
        detail:
          "Opening Bank Transactions waited on eight requests in a row before the first line appeared — two to eight seconds — and all that time the table said \"No bank transactions\" and \"0 results\". The lines now come in one request, ahead of everything else on the screen, and until they do the table shows that it is loading, as do the Statement imports and Bank feed syncs lists underneath. The lines, suggestions and matches shown are the same as before.",
        route: "/banking",
      },
      {
        kind: "changed",
        title: "A table that is still loading no longer says it is empty",
        detail:
          "Every list in the app now shows only its loading spinner until its rows arrive, instead of its empty message faintly underneath. The empty message appears only when the list has loaded and found nothing.",
      },
    ],
  },
  {
    version: "1.91",
    date: "2026-10-08",
    headline: "Every request checks your sign-in without waiting on the sign-in service.",
    changes: [
      {
        kind: "changed",
        title: "Pages no longer wait twice on the sign-in service",
        detail:
          "Before every page, menu click and save, the app used to ask the sign-in service who you are, and then ask it again while drawing the page. The first check now reads your sign-in from its digital signature, which needs no call at all, so each request waits on the sign-in service once instead of twice — and a slow moment there no longer holds up every click. Signing in, signing out and staying signed in work as before.",
      },
    ],
  },
  {
    version: "1.90",
    date: "2026-10-08",
    headline: "Reverse on Journal Entries works.",
    changes: [
      {
        kind: "fixed",
        title: "Reverse a journal entry",
        detail:
          "Reverse on Journal Entries always failed with \"Could not find the function … acc_reverse_entry … in the schema cache\": the dialog did not send the date the reversal posts on, which the books require. The dialog now asks for it, starting from the entry's own date — change it to post the reversal in another period. The original entry stays as it was; the reversal is a new entry that undoes it.",
        route: "/journal",
      },
    ],
  },
  {
    version: "1.89",
    date: "2026-10-08",
    headline: "A bank feed can be disconnected, and a bank-feed sync can be undone.",
    changes: [
      {
        kind: "added",
        title: "Disconnect a bank feed",
        detail:
          "The bank connection on Banking has Disconnect. It removes the connection at Plaid, then in OneBook; the lines already in Bank Transactions stay, and the account can be connected again. A connection whose sync failed no longer stays \"attention required\" for good. If Plaid does not confirm the removal, nothing changes and the dialog says why, unless you tick Disconnect in OneBook only — the connection then keeps a note that Plaid was not told.",
        route: "/banking",
      },
      {
        kind: "added",
        title: "Undo a bank-feed sync",
        detail:
          "Bank feed syncs, below the bank connection, lists the syncs that changed something or failed. Undo takes back the newest: the lines it added are removed, and the lines it changed or removed come back as they were. Syncs are taken back newest first, and a sync is held while a line it added has been matched, coded or ignored. Disconnect and Undo both ask for a reason. Undone lines do not come back with the next sync; to fetch them again, disconnect the bank and connect it again. A sync that failed part-way is the exception: the next sync fetches its changes again.",
        route: "/banking",
      },
    ],
  },
  {
    version: "1.88",
    date: "2026-10-08",
    headline: "Opening a page no longer sets off a request for every menu link on it.",
    changes: [
      {
        kind: "changed",
        title: "Menu links load ahead only when you point at them",
        detail:
          "The menu used to load every page it listed in the background as soon as a page opened — about twenty requests each time, each one asking the server who you are and which company is open. Now a menu link loads ahead when the pointer is over it, the keyboard focus is on it, or a finger touches it, so the page you are about to open still gets its head start and the server is not kept busy with pages nobody opened.",
      },
    ],
  },
  {
    version: "1.85",
    date: "2026-10-07",
    headline: "Bank lines reconciled from a statement are matched in Bank Transactions when the month is signed off.",
    changes: [
      {
        kind: "fixed",
        title: "Reconciled bank lines no longer wait for review",
        detail:
          "A statement imported into a reconciliation, or through From statement files, put its lines in Bank Transactions and ticked the book lines they paired with — but never matched the two, so every line of a signed-off month still showed For review with Approve and Reject. Now Complete, and each month From statement files signs, matches each bank line to the book line its statement line paired with, and says how many. A bank line already matched to another entry, ignored, or of the opposite sign to the books is left as it was, and the message says how many to check. The months signed off before this release were matched once in the same way, so their bank lines now show as matched in Bank Transactions instead of For review; no figure in the books changes.",
        route: "/banking",
      },
      {
        kind: "changed",
        title: "A recoded line's Category is easier to read",
        detail:
          "The Category cell of a line recoded out of Uncategorized now shows the account, then Recoded from Uncategorized, then the line's own entry and the recode entry (JE-… → JE-…), with Undo recode and Create rule. Change is no longer offered on a recoded line: it sat beside Undo recode and voided the line's own entry when pressed by mistake. To code a recoded line again, Undo recode first.",
        route: "/banking",
      },
      {
        kind: "fixed",
        title: "A statement file that cannot be tied to its import says so",
        detail:
          "When a kept statement file could not be tied to its import, or to a reconciliation brought forward from it, only the server's log knew. The screen now says so, and where the file is: in Reports › Saved, or to be attached on the reconciliation.",
        route: "/banking",
      },
      {
        kind: "fixed",
        title: "Attach the statement: a clearer message, and no stuck dialogs",
        detail:
          "When the file chosen has a different number of lines, the message now reads \"This reconciliation kept N lines from <first day> to <statement date>; this file has M lines in those days.\" Attach the statement waits until the reconciliation's figures have loaded, and the Attach and Import dialogs stop spinning and say why when the server cannot be reached.",
        route: "/banking/reconcile",
      },
    ],
  },
  {
    version: "1.84",
    date: "2026-10-07",
    headline: "Every page starts sooner: it asks the database fewer questions one after another.",
    changes: [
      {
        kind: "changed",
        title: "Pages begin to appear sooner",
        detail:
          "Before drawing anything, each page used to ask the database seven questions in a row — which company is open (several times over), who is signed in, and what they may do. It now asks the ones that do not depend on each other at the same time, and asks each only once, so the wait before a page starts to appear is three questions long instead of seven. Nothing on the pages changes.",
      },
    ],
  },
  {
    version: "1.83",
    date: "2026-10-06",
    headline: "The bank's statement file is kept with what was read from it, and can be opened later as evidence.",
    changes: [
      {
        kind: "added",
        title: "The statement file is kept",
        detail:
          "Every statement OneBook reads is now kept as the bank gave it: from Banking › Import statement, from Bank Reconciliation › From statement files, and from Import statement inside a reconciliation. Nothing to tick. The same file is kept once, however many reconciliations are made from it — a CSV year cut into twelve months is one file. If a file cannot be kept (larger than 10 MB, or the network fails), the import or the reconciliation goes on and the message says so.",
        route: "/banking/reconcile",
      },
      {
        kind: "added",
        title: "View the statement file",
        detail:
          "A reconciliation shows Statement file with View and Download, and its report names the file, the day it was kept and the first 12 characters of its SHA-256, so a printed report can be matched to the file. Statement imports on Banking show View beside the file name. View opens the file inside OneBook: a PDF drawn page by page, a CSV as a table, an OFX, QFX, QBO or QIF download as text — the file itself is never opened by the browser.",
        route: "/banking",
      },
      {
        kind: "added",
        title: "Attach the statement",
        detail:
          "A reconciliation without its file — one made before this release, or one whose file could not be kept — offers Attach the statement. The file chosen is read here and attached only if it is that reconciliation's statement: the same closing balance and, when the reconciliation kept the statement's lines, the same lines. Otherwise nothing is kept and the message says what differs. Attaching changes none of the reconciliation's figures.",
        route: "/banking/reconcile",
      },
      {
        kind: "changed",
        title: "Reports › Saved shows PDFs and bank downloads",
        detail:
          "Kept statement files are listed in Reports › Saved under Bank. Its viewer now draws a PDF page by page and shows a bank download as text, besides the CSV table it already had. A file that is the statement of a reconciliation or an import cannot be archived.",
        route: "/reports/saved",
      },
    ],
  },
  {
    version: "1.82",
    date: "2026-10-06",
    headline: "What the bank shows and the books do not is added from the reconciliation, in one click.",
    changes: [
      {
        kind: "added",
        title: "Add all to the books",
        detail:
          "In a reconciliation, a box above the statement lines lists each line the bank shows and the books do not, with the account it would post to: the card, related company, rule or history that places it, or Uncategorized Income or Uncategorized Expense when nothing does. Add all posts every one, dated as the bank has it — or, if any one cannot be posted, none — then pairs and ticks them. A line dated in a month already reconciled is not added from here. Completing the reconciliation is still your click.",
        route: "/banking/reconcile",
      },
      {
        kind: "added",
        title: "Recode a line from Uncategorized",
        detail:
          "In Bank Transactions, Needs coding in the posted-to filter lists the lines still in Uncategorized. Recode moves a line to the account it belongs in with a second entry on the same day, so the line's own entry and any month it was reconciled in stay exactly as they were; Undo recode takes it back. Coding history learns from it: the next line like it is suggested to the account it was recoded to.",
        route: "/banking",
      },
      {
        kind: "added",
        title: "Uncategorized Income and Uncategorized Expense in every chart",
        detail:
          "Every company's chart of accounts has the two holding accounts: the ones it already had under those names, or new ones at 4999 and 6999 — or the nearest free code below.",
        route: "/accounts",
      },
      {
        kind: "changed",
        title: "Change refuses a line in a signed-off month",
        detail:
          "Taking back a coded line in Bank Transactions now refuses one ticked in a completed reconciliation, because voiding it would change a month somebody signed off without a word. Reopen that reconciliation first — or, for a line in Uncategorized, recode it.",
        route: "/banking",
      },
    ],
  },
  {
    version: "1.81",
    date: "2026-10-05",
    headline: "A year of bank statements is reconciled in one pass, and a person signs it off.",
    changes: [
      {
        kind: "added",
        title: "Reconcile from statement files",
        detail:
          "On Bank Reconciliation, From statement files takes one statement or a year of them: PDF statements, or a CSV export with a running balance column, which is cut into calendar months. Each closing balance is read from the file. A month missing from the run, a month already signed off, a month not over yet, a reconciliation already in progress on the account, and a file that prints no closing balance are each said before anything happens.",
        route: "/banking/reconcile",
      },
      {
        kind: "added",
        title: "Preview, then sign off the months that agree",
        detail:
          "Preview walks the months oldest first against the books and writes nothing: each month Agrees, Needs a look (it agrees only on its balance, with lines that did not pair), or Does not agree, and every statement line shows how it paired. Sign off signs the months that agree in one click, each checked again as it is signed. The first month that does not agree is started as a reconciliation in progress, with its pairs ticked, for you to finish.",
        route: "/banking/reconcile",
      },
      {
        kind: "changed",
        title: "From a PDF statement is now From statement files",
        detail:
          "The button opens a page that takes one file or many, in place of the dialog that took one PDF. As before, the account's first reconciliation can be brought forward, and a month that does not agree opens for you to finish.",
        route: "/banking/reconcile",
      },
    ],
  },
  {
    version: "1.80",
    date: "2026-10-05",
    headline: "Every page downloads less before it can be used.",
    changes: [
      {
        kind: "changed",
        title: "Pages no longer download the sign-in library until you need it",
        detail:
          "Every signed-in page used to download the library behind Sign out and report attachments, whether anyone signed out or attached a file or not. It now loads on that click, so each page carries less, and Sign out or sending a report with a file takes a moment longer the first time. Nothing else changes.",
      },
    ],
  },
  {
    version: "1.79",
    date: "2026-10-05",
    headline: "A reconciliation can start from the statement's PDF, and the statement's lines pair with the books.",
    changes: [
      {
        kind: "added",
        title: "Start a reconciliation from a PDF statement",
        detail:
          "On Bank Reconciliation, From a PDF statement reads the statement's period, opening and closing balances and lines, and starts a reconciliation dated the statement's last day at its closing balance — nothing retyped. The lines are imported into Bank Transactions, kept with the reconciliation and paired with the books, and every pair is ticked. Nothing is posted, and nothing completes until you click Complete.",
        route: "/banking/reconcile",
      },
      {
        kind: "added",
        title: "The first reconciliation of an account can be brought forward",
        detail:
          "When an account has never been reconciled and the books on the day before the statement's period hold exactly the opening balance the statement prints, Bring forward and start signs off every earlier line as one reconciliation, marked Brought forward with the statement that proved it. When they differ, the dialog says by how much and the earlier lines stay open.",
        route: "/banking/reconcile",
      },
      {
        kind: "changed",
        title: "Import statement inside a reconciliation takes every statement file",
        detail:
          "A PDF, CSV, OFX, QFX, QBO or QIF file, where it took only CSV. Each statement line says how it paired — Paired by date and amount, by check number, or by amount within 5 days, and not ticked when its book line was unticked by hand — or Not in the books, or After the statement date. A link codes the lines the books do not have in Bank Transactions, and Match again pairs them once they are posted. Book lines the statement does not show are marked Outstanding. When a PDF closes on another figure than the reconciliation, Use takes the statement's closing balance; when it opens on another figure than the reconciliation begins at, the reconciliation says so. A reconciliation started before 1.79 shows its statement once the statement is imported there.",
        route: "/banking/reconcile",
      },
    ],
  },
  {
    version: "1.78",
    date: "2026-10-03",
    headline: "A bank statement in PDF can be imported, and it proves itself before it is.",
    changes: [
      {
        kind: "added",
        title: "PDF statements on Import statement",
        detail:
          "Choose the PDF your bank gives you. OneBook reads its period, its opening and closing balances and every line, and shows whether the opening balance plus the lines comes to the closing balance before anything is imported; if it does not, the button says Import anyway. A PDF that holds several accounts offers each one, and a scanned or password-locked PDF says so. The file never leaves your browser.",
        route: "/banking",
      },
      {
        kind: "fixed",
        title: "Two identical lines in one file are two lines",
        detail:
          "Two $5.00 fees on the same day in one statement used to arrive as one. Every file format now keeps both, and importing the same file again still adds nothing.",
        route: "/banking",
      },
    ],
  },
  {
    version: "1.77",
    date: "2026-10-02",
    headline: "Money between your own companies is owed, never income or a cost.",
    changes: [
      {
        kind: "added",
        title: "Related companies in Bank Rules",
        detail:
          "Add each company the same owners run with the words your bank prints for it and the one account that carries what it owes you or you owe it — a current asset or a liability, never income or an expense. The table shows the balance with each today: Owes us, We owe, or Settled.",
        route: "/banking/rules",
      },
      {
        kind: "added",
        title: "Lines naming a related company go to its account",
        detail:
          "On Review import and Bank Transactions, money in or out that names a related company is offered as Between companies, to that company's account, before any rule or history. Lines coded before 1.77 are not changed, and the other company's books are not written: record its side there.",
        route: "/banking",
      },
      {
        kind: "changed",
        title: "A line two registered entries claim names them",
        detail:
          "When two cards, loans or related companies claim one line, Review import proposes nothing and says which: \"Matches Example Affiliate and 2050 Example Card — code it yourself\". Bank Transactions suggests nothing for it.",
        route: "/banking",
      },
    ],
  },
  {
    version: "1.76",
    date: "2026-10-01",
    headline: "A loan instalment is split into principal and interest, and only the interest is an expense.",
    changes: [
      {
        kind: "added",
        title: "Loans in Cards and loans",
        detail:
          "Add a loan with the words your bank prints for its payments, the account its interest goes to, and how the interest is worked out: a rate a year, a fixed amount each payment, or typed from the lender's statement each time.",
        route: "/banking/rules",
      },
      {
        kind: "added",
        title: "Loan payments split on Review import and Bank Transactions",
        detail:
          "A payment to a registered loan is offered as principal to the loan and interest to its expense account, with how the interest was estimated — the balance owed on the books × the rate ÷ 12. Split… changes the interest to the lender's figure; the principal is what is left. A loan payment is never ticked for you and is never part of Code all. Loan payments posted before 1.76 are not changed: correcting earlier interest is an adjusting entry for your accountant.",
        route: "/banking",
      },
      {
        kind: "changed",
        title: "An entry with several accounts shows all of them on Bank Transactions",
        detail:
          "A line posted to more than one account — a split loan payment, or a deposit of several items — shows its first account with \"+ 1 more account\" under it, and every account named on hover. Before, one of them was shown and the others were not mentioned.",
        route: "/banking",
      },
    ],
  },
  {
    version: "1.75",
    date: "2026-10-01",
    headline: "A payment to a credit card is recognized as one, and never suggested as an expense.",
    changes: [
      {
        kind: "added",
        title: "Cards and loans on Bank Rules",
        detail:
          "Add each credit card with the words your bank prints for its payments, or its last four digits — both are filled in from the account's name. While you type, the form shows how many past payments to that card the words catch and lists the ones they miss.",
        route: "/banking/rules",
      },
      {
        kind: "added",
        title: "Card payments on Review import and Bank Transactions",
        detail:
          "A payment out that carries a card's words or last four is offered as a card payment and posted whole to the card account, before any rule or history — paying a card repays a balance, and the costs were the card's own charges. A line that two cards claim gets no suggestion, so nobody's guess decides which balance it repays.",
        route: "/banking",
      },
    ],
  },
  {
    version: "1.74",
    date: "2026-10-01",
    headline: "The transaction list and the Beancount file no longer time out on a large book.",
    changes: [
      {
        kind: "fixed",
        title: "Transaction List over a long window, and the Beancount file of a large book",
        detail:
          "Both read every transaction through one query whose time grew with the square of the number of entries, so a book of a few thousand entries passed the database's time limit and the page or the file failed. The query now takes one pass: a whole book of five thousand entries returns in about half a second instead of failing, with exactly the same rows.",
        route: "/reports/transactions",
      },
    ],
  },
  {
    version: "1.73",
    date: "2026-10-01",
    headline: "The Beancount file now checks itself against every reconciled bank statement.",
    changes: [
      {
        kind: "added",
        title: "Balance lines from reconciled statements",
        detail:
          "Each completed bank reconciliation adds a balance line to the Beancount file: the book balance on the statement date as it stood when the reconciliation was completed, dated the day after. If an entry in that period is later added, voided or missed, bean-check refuses the file. A comment beside each line gives the statement balance and how many lines had not yet cleared.",
        route: "/reports/beancount",
      },
    ],
  },
  {
    version: "1.72",
    date: "2026-09-30",
    headline: "Transfers between your own accounts, and the owner's money in and out, are recognised on Review import.",
    changes: [
      {
        kind: "added",
        title: "Transfers between your bank accounts",
        detail:
          "When money leaves one of your bank accounts and the same amount arrives in another within a few days, Review import offers them as one transfer. Posting makes a single entry and matches both lines, so neither half is coded to income or expense. A line that reads as a transfer and names another of your accounts, by its name or last four digits, is offered as a transfer to it. Change on either line takes the whole transfer back.",
        route: "/banking",
      },
      {
        kind: "added",
        title: "Shareholder funding pairs",
        detail:
          "Money in and money out of the same amount on one account within a few days is offered as shareholder funding, posted to the account you choose. It is never ticked for you — equal amounts also happen by coincidence — and each entry says what answered it: \"CHECK 1303, answered by WIRE IN on 2026-02-09\".",
        route: "/banking",
      },
      {
        kind: "added",
        title: "The Pairs setting",
        detail:
          "Banking › Rules sets where funding pairs post, suggested from an account named like Shareholder Loan, and how many days apart a pair may be: the same day, or up to 30.",
        route: "/banking/rules",
      },
    ],
  },
  {
    version: "1.71",
    date: "2026-09-30",
    headline: "Upload a bank statement and it arrives categorised — review it, then post it in one click.",
    changes: [
      {
        kind: "added",
        title: "Review import",
        detail:
          "After a statement is imported, every new line shows what OneBook proposes: a match to an entry already in the books, the one open invoice or bill it pays, or an account from your bank rules or from how the same name was coded before. Change any line, untick any line, then Post. Nothing is posted until you do, and lines you leave stay waiting on Bank Transactions. An import with lines still waiting can be reviewed again from Statement imports.",
        route: "/banking",
      },
      {
        kind: "added",
        title: "Statements in OFX, QFX, QBO and QIF",
        detail:
          "Import the Quicken or QuickBooks download your bank offers, as well as CSV. A file downloaded twice is recognised by the bank's own transaction id, even when the bank rewords a description, and a file for a different account number is flagged before import.",
        route: "/banking",
      },
      {
        kind: "added",
        title: "Choose a CSV's columns",
        detail:
          "When a CSV's headings are not ones OneBook knows, choose which column is the date, description, amount or money out and money in, reference and balance, whether dates are day-first, and whether the file writes payments as positive. The choice is remembered for that bank account on this browser.",
        route: "/banking",
      },
    ],
  },
  {
    version: "1.70",
    date: "2026-09-29",
    headline: "Bank lines suggest their own account — from your rules, or from how you coded them before.",
    changes: [
      {
        kind: "added",
        title: "Suggestions on bank lines waiting to be coded",
        detail:
          "A waiting line shows the account it usually goes to — \"Usually 6300 Rent · 11 of 11\" — once the same name has gone to the same account at least twice and at least three times in four. Use posts it; nothing is posted until someone does. A line that already matches an entry in the ledger gets no suggestion.",
        route: "/banking",
      },
      {
        kind: "added",
        title: "Code all",
        detail:
          "Above Bank Transactions, a count of the waiting lines that have a suggestion, and a button that posts up to 100 of them after listing each one with where it goes and why. A line whose suggestion changed in the meantime is not posted, and says so.",
        route: "/banking",
      },
      {
        kind: "added",
        title: "Bank rules",
        detail:
          "Banking › Rules: words or a regular expression, money in or out, an amount range, and the account. The first rule that matches suggests the account, ahead of history. Each rule shows how many waiting lines it matches; rules can be reordered, switched off and deleted, and every change is in the audit log.",
        route: "/banking/rules",
      },
      {
        kind: "added",
        title: "Create a rule from a bank line",
        detail: "Create rule under a line's Category opens the rule form filled from that line — its name, its direction and its account.",
        route: "/banking",
      },
    ],
  },
  {
    version: "1.69",
    date: "2026-09-29",
    headline: "Banking shows every line, however many there are.",
    changes: [
      {
        kind: "fixed",
        title: "Bank Transactions, the Banking overview and Reconcile stopped at 1,000 lines",
        detail:
          "A company with more than a thousand bank lines saw only the first thousand in the all-accounts view, some lines showed \"Matched elsewhere\" instead of the account they were posted to, the Banking overview left out the newest lines, and Find ledger matches could offer a ledger line another bank line already held. Every list on these screens now reads all of its lines.",
        route: "/banking",
      },
    ],
  },
  {
    version: "1.68",
    date: "2026-09-29",
    headline: "A New form opened from a link no longer redraws the page.",
    changes: [
      {
        kind: "fixed",
        title: "Opening a New invoice, bill, expense or other form from a link, a refresh or a new tab",
        detail:
          "When a page was opened straight to its New form — a bookmarked or shared link, a refresh, or New company from the company list — the browser drew the page twice and logged an error. The form now opens once the page has loaded, the same as when you pick it from the New menu.",
        route: "/invoices",
      },
    ],
  },
  {
    version: "1.67",
    date: "2026-09-29",
    headline: "A chart of accounts for jewelry and retail, and a chart you can read by section.",
    changes: [
      {
        kind: "added",
        title: "Start a new company with the Retail & Jewelry chart",
        detail:
          "When creating a company, choose Retail & Jewelry instead of Standard: 84 accounts with every bank account in one section, inventory by kind, fixtures and equipment, customer deposits and gift cards, long-term loans, and jewelry sales and cost of sales, each sub-account under its parent.",
        route: "/settings/companies",
      },
      {
        kind: "changed",
        title: "The chart of accounts reads by section",
        detail:
          "Accounts are grouped the way the statements read them — bank accounts, receivables and inventory, non-current assets, current and non-current liabilities, equity, income, cost of goods sold, operating expenses — with sub-accounts indented under their parent and codes in number order. Undeposited Funds sits with the bank accounts. A search shows each match in its section, under its parent.",
        route: "/accounts",
      },
      {
        kind: "added",
        title: "Non-current liabilities",
        detail:
          "A new account type for long-term loans, notes payable and lease liabilities. The Balance Sheet shows them in their own Long-term Liabilities group, and an import from QuickBooks or Wave now files long-term liabilities there instead of with current ones.",
        route: "/reports",
      },
      {
        kind: "fixed",
        title: "Contra accounts are no longer questioned for running the other way",
        detail:
          "An account can be marked Contra — Accumulated Depreciation, Allowance for Doubtful Accounts, Sales Returns, Owner's Draw. The Exception Report no longer lists them as balances pointing the wrong way. The two system contra accounts are marked already.",
        route: "/reports/exceptions",
      },
      {
        kind: "changed",
        title: "A sub-account has its parent's type",
        detail:
          "Choosing a parent now offers only accounts of the same type, and a mismatched parent is refused, so a sub-account always adds up inside its parent's section.",
        route: "/accounts",
      },
      {
        kind: "fixed",
        title: "Editing an inactive account no longer makes it active again",
        detail:
          "Saving a change to an inactive account — its name, its cash flow role — used to set it back to Active. An edit now changes only what was edited; use Activate to bring an account back.",
        route: "/accounts",
      },
    ],
  },
  {
    version: "1.66",
    date: "2026-09-28",
    headline: "The five financial statements, set out on paper, with every figure opening onto the entries behind it.",
    changes: [
      {
        kind: "changed",
        title: "Profit and Loss, Balance Sheet, Trial Balance, Budget vs Actual and Statement of Equity read like statements",
        detail:
          "Each is headed with the company, the dates and the basis, and set out the way an accountant sets one out: sections, accounts nested under their parent with a subtotal, a rule above each total and a double rule under the last. The Balance Sheet groups assets into cash and bank, receivables, other current and long-term, and shows earlier years' profit and this year's on separate lines. No figure changes.",
        route: "/reports",
      },
      {
        kind: "added",
        title: "Click any figure to see the entries behind it",
        detail:
          "Every amount on the five statements, totals included, opens a list of the posted lines that make it up — which always adds up to the figure you clicked. Click a line to see the whole transaction.",
        route: "/reports",
      },
      {
        kind: "changed",
        title: "One period picker and one Compare list",
        detail:
          "Pick This month through All dates, or your own dates, and compare with the previous period, the previous year, or a column per month, quarter or year. Copy the report, save it as CSV, PDF or Excel, or print it.",
        route: "/reports",
      },
    ],
  },
  {
    version: "1.65",
    date: "2026-09-28",
    headline: "The Working Trial Balance: what the books said, what was adjusted and why, and what they say now.",
    changes: [
      {
        kind: "added",
        title: "Working Trial Balance",
        detail:
          "The trial balance in three column pairs — unadjusted, adjustments, adjusted — for any period, with every adjusting entry listed underneath with the reason for it. Earlier years' profit is carried on one retained-earnings line so all three pairs balance. Click an adjustment to see the whole entry. Save it as PDF, Excel or CSV.",
        route: "/reports/working-trial-balance",
      },
      {
        kind: "added",
        title: "Mark an entry as an adjusting entry",
        detail:
          "Open an entry on the Journal screen and tick Adjusting entry, with a note saying why. Nothing is inferred from the date or the accounts: an entry is an adjustment because somebody said so. An entry in a closed period asks once before it changes, and every mark is recorded in the audit log. Marking changes no balance.",
        route: "/journal",
      },
      {
        kind: "changed",
        title: "Depreciation counts as an adjusting entry",
        detail:
          "Every depreciation charge, including those already posted, is marked adjusting, so it appears in the middle column of the Working Trial Balance. The charge itself is unchanged.",
        route: "/fixed-assets",
      },
    ],
  },
  {
    version: "1.64",
    date: "2026-09-28",
    headline: "The Exception Report and the Beancount Export, laid out as reports you can work from.",
    changes: [
      {
        kind: "fixed",
        title: "Entries recorded more than once no longer groups different payers together",
        detail:
          "A bank line has no customer or vendor, so the check used to treat every bank line as having the same name — two transfers of the same amount on the same day, from two different people, were listed as one payment recorded twice. The check now compares the name the report shows: the customer or vendor, or else the bank's own description. Fewer lines are flagged, and the ones that are really do look alike.",
        route: "/reports/exceptions",
      },
      {
        kind: "changed",
        title: "The Exception Report reads like a report",
        detail:
          "Pick a period — This month, This quarter, This year, the last three or five years, All dates or your own dates — and the report is headed with the company, the dates and the basis. Each check says what it found and why it matters. Look-alike entries are grouped with a count, every entry shows its type and number, and a bank line shows the bank's description instead of a dash. Save it as PDF, Excel or CSV.",
        route: "/reports/exceptions",
      },
      {
        kind: "added",
        title: "Click a line to see the whole transaction",
        detail:
          "A side sheet opens with the document and its lines, the double entry, the payments that settled it or the invoices it paid, and the entry as it appears in the Beancount file — without leaving the report. Account names open that account's General Ledger in a new tab.",
        route: "/reports/exceptions",
      },
      {
        kind: "changed",
        title: "The Beancount Export shows the file it hands over",
        detail:
          "The whole ledger file is on the page, with account names that open their ledger and amounts that open their entry. Copy puts the file on the clipboard and Save file downloads it; both need the Export company data permission and both are recorded in the audit log.",
        route: "/reports/beancount",
      },
    ],
  },
  {
    version: "1.63",
    date: "2026-09-26",
    headline: "The whole ledger as a Beancount file.",
    changes: [
      {
        kind: "added",
        title: "Beancount Export",
        detail:
          "Download every posted entry as a Beancount v3 file, ready for bean-check and Fava. Invoices and the payments that settle them share a link, so they stay grouped, and each transaction keeps its OneBook entry number. Amounts are in each entry's own currency. Downloading needs the Export company data permission and is recorded in the audit log.",
        route: "/reports/beancount",
      },
    ],
  },
  {
    version: "1.62",
    date: "2026-09-26",
    headline: "The checks a reviewer runs by hand, in one report.",
    changes: [
      {
        kind: "added",
        title: "Exception Report",
        detail:
          "Eight checks over the books: entries recorded more than once, a check number used twice on one account, money received but not yet banked, a balance pointing the wrong way, a year with income and no costs, bank accounts not agreed to a statement, entries dated in the future, and anything still sitting in a holding account. Nothing here is proof of a mistake — each line is a question worth answering.",
        route: "/reports/exceptions",
      },
      {
        kind: "added",
        title: "Every check is shown, even when it finds nothing",
        detail:
          "A check that found nothing says so, and a check that could not run says that instead. The report never changes a figure.",
        route: "/reports/exceptions",
      },
      {
        kind: "fixed",
        title: "Reports on a large book no longer stop at the thousandth row",
        detail:
          "The database hands back at most 1,000 rows to a single request and says nothing when it does. The Transaction List report, the P&L and Balance Sheet, the dashboards, inventory, and the Exception Report all read past that limit now, so on a book with more than 1,000 entries in a range, or more than 1,000 month-account pairs, totals on those books can differ from what was shown before — they are now complete.",
      },
    ],
  },
  {
    version: "1.61",
    date: "2026-08-24",
    headline: "Lists fit the screen. No more scrolling sideways to read a row.",
    changes: [
      {
        kind: "fixed",
        title: "A bank line reads across one screen instead of two",
        detail:
          "Bank Transactions spent 200px on the account name — the same bank on "
          + "every row, and the one already chosen in the filter above — and "
          + "135px on a reference column that was empty on most lines, while "
          + "Match and Status sat off the right-hand edge. Both now read on the "
          + "second line under the description, the status joins the Match "
          + "column, and the description takes the room that frees up.",
        route: "/banking",
      },
      {
        kind: "changed",
        title: "Every list is held to the width of its box",
        detail:
          "Columns whose content has a known length — a date, an amount, a "
          + "status, a button — take a fixed width from one shared set. The "
          + "column holding text somebody typed takes whatever is left. Facts "
          + "that used to cost a column of their own read on a second line "
          + "under the row's own name, so nothing was removed. Fifteen screens "
          + "changed, and a check now runs over every list at two screen sizes "
          + "so the next new table cannot bring the sideways scrolling back.",
      },
      {
        kind: "fixed",
        title: "Dragging a column no longer creates a scrollbar",
        detail:
          "Widening a column takes its room from the elastic column beside it "
          + "and stops when that column reaches its floor, instead of making "
          + "the whole table wider than the screen. Column widths saved before "
          + "this release are reset once, because those widths are the layout "
          + "being fixed.",
      },
      {
        kind: "fixed",
        title: "The feedback queue itself fitted the screen last",
        detail:
          "Feedback triage ran 823px past its box — the widest offender in the "
          + "app, on the screen where this very report was read. Where a report "
          + "came from and who filed it now read under the description.",
        route: "/settings/feedback",
      },
    ],
  },
  {
    version: "1.60",
    date: "2026-08-22",
    headline: "Access to a company now follows the role, and only the role.",
    changes: [
      {
        kind: "fixed",
        title: "An account with no company no longer lands in the first company's books",
        detail:
          "Access was recorded in two places that could disagree, and when the "
          + "register had no answer the app fell back to the first company's "
          + "ledger. An account could therefore read real books while its own "
          + "company switcher showed nothing at all. Access is now decided by "
          + "one thing — the role inside each company — and an account entitled "
          + "to none is told so plainly instead of being shown somebody else's "
          + "figures.",
      },
      {
        kind: "changed",
        title: "Suspending somebody takes effect everywhere at once",
        detail:
          "Suspending or offboarding a user now removes that company from their "
          + "switcher immediately. There is no second record to remember to "
          + "update, and no way for the two to drift apart.",
        route: "/settings/users",
      },
    ],
  },
  {
    version: "1.59",
    date: "2026-08-22",
    headline: "Four overview screens now show work instead of metrics.",
    changes: [
      {
        kind: "changed",
        title: "The Actions column on Invoices lines up",
        detail:
          "It held three icon buttons and up to three coloured text buttons, a "
          + "different set per status — so a paid invoice showed three controls "
          + "and a draft showed five, and nothing lined up down the column. Now "
          + "it matches Bills and Payments: attachments, Issue on a draft, and "
          + "everything else behind one menu. View lines, Download PDF, Write "
          + "off and Void are all still there, one click away.",
        route: "/invoices",
      },
      {
        kind: "changed",
        title: "Sales opens with who to chase",
        detail:
          "Instead of four metric cards and a revenue chart, the first thing on "
          + "the screen is a list of overdue invoices — named customer, invoice "
          + "number, how many days late, how much — longest overdue first. Each "
          + "row can be assigned to somebody, given a date, or set aside with a "
          + "reason.",
        route: "/sales",
      },
      {
        kind: "changed",
        title: "Purchases opens with what to settle",
        detail:
          "Bills that are late or due this week, goods that arrived and were "
          + "never billed, and payments sitting against no bill — one list, "
          + "because they compete for the same hour. The received-not-billed "
          + "check is new: it finds liabilities the supplier has not invoiced "
          + "yet, which nothing else in One Book was looking for.",
        route: "/purchases",
      },
      {
        kind: "changed",
        title: "Banking opens with what needs matching",
        detail:
          "Unmatched lines oldest first, with the account and how long each has "
          + "waited. Pending card authorisations are excluded and the screen "
          + "says so, rather than counting money the bank has not committed to.",
        route: "/banking/overview",
      },
      {
        kind: "changed",
        title: "Inventory says when stock and the ledger disagree",
        detail:
          "Negative stock and unposted depreciation are listed as work. If the "
          + "value of what is on hand does not equal the inventory control "
          + "account, that goes to the top and cannot be set aside — until it is "
          + "explained, neither figure can be relied on.",
        route: "/inventory",
      },
    ],
  },
  {
    version: "1.58",
    date: "2026-08-22",
    headline: "The accounting screen asks the database less than half as much.",
    changes: [
      {
        kind: "changed",
        title: "The twelve-month chart is one question, not twelve",
        detail:
          "Drawing the trend used to run one query per month and wait for all "
          + "twelve. It is now a single call, and every figure it produces was "
          + "compared against the old path month by month before the old one was "
          + "removed. A page load asks the database 25 things where it used to "
          + "ask 61.",
        route: "/accounting",
      },
      {
        kind: "fixed",
        title: "Ageing reconciled against the wrong day",
        detail:
          "The receivables and payables ageing reports checked their total "
          + "against the control account using the server's date rather than the "
          + "company's. For a company on New York time that is tomorrow from 8pm "
          + "local. The two figures matched unless somebody had post-dated an "
          + "entry, which is why it went unnoticed. Every figure on the "
          + "accounting screen now speaks for the same day.",
        route: "/accounting",
      },
    ],
  },
  {
    version: "1.57",
    date: "2026-08-21",
    headline: "Closing a month, with the checking done for you.",
    changes: [
      {
        kind: "added",
        title: "Period close mode",
        detail:
          "The accounting screen now has a second mode that answers a different "
          + "question: can this month be signed off. It lists what has to be true "
          + "before it can be — the trial balance, each control account, the "
          + "bank, the approvals, anything still in draft — with what is "
          + "stopping the close at the top and the figures behind every line. "
          + "Nothing on it can be ticked: a step is done because the books say so, "
          + "so the list cannot be talked into agreeing.",
        route: "/accounting?mode=close",
      },
      {
        kind: "changed",
        title: "Every check is made at the period end, not today",
        detail:
          "The daily panel says whether the books are safe right now. The close "
          + "checklist asks whether they were safe on the last day of the month, "
          + "which is a different question the moment anybody posts a correction "
          + "into the next month. Every figure on the checklist is read at the "
          + "period end and says which date it came from.",
        route: "/accounting?mode=close",
      },
      {
        kind: "added",
        title: "How long the last closes took",
        detail:
          "The close panel shows how many days after month end each of the last "
          + "closes actually happened, and the typical figure across them. It is "
          + "measured from the period's own close record — nothing new is "
          + "tracked, and a month that was reopened and closed again counts from "
          + "the second close.",
        route: "/accounting?mode=close",
      },
      {
        kind: "added",
        title: "When to start closing",
        detail:
          "A period left open after the last day it covers is flagged with no "
          + "setting at all. Being reminded before that — three days out, or "
          + "five — is a judgement, so it waits on a number you set under Work "
          + "policy, and until then it says nothing rather than nagging on a "
          + "schedule nobody agreed to.",
        route: "/settings/work-policy",
      },
    ],
  },
  {
    version: "1.56",
    date: "2026-08-21",
    headline: "The accounting screen explains itself, and shows its working.",
    changes: [
      {
        kind: "added",
        title: "What changed and why",
        detail:
          "A new section on the accounting screen says what is worth " +
          "knowing \u2014 the trial balance out, a subledger no longer " +
          "agreeing, periods still open, a scheduled run that posted " +
          "nothing, receivables up on last month \u2014 with the figures " +
          "it reached that from printed beside it and one place to go. " +
          "Every line comes from a named rule, so a disagreement has " +
          "something to point at.",
        route: "/accounting",
      },
      {
        kind: "added",
        title: "Say what your company means by urgent, and by late",
        detail:
          "A new Work policy page sets the materiality threshold, how long " +
          "an approval may wait, and how long a bank line may stay " +
          "unmatched. Leaving one empty is a real answer: the rule that " +
          "needs it says nothing and the screen names it, rather than " +
          "judging by a number nobody chose. Changes are audited and every " +
          "version is kept, so the question \"what was the threshold when " +
          "this was judged\" has an answer.",
        route: "/settings/work-policy",
      },
    ],
  },
  {
    version: "1.55",
    date: "2026-08-21",
    headline: "The accounting queue is work people own, not a list of alerts.",
    changes: [
      {
        kind: "added",
        title: "Pick work up, put it down, or say why it can wait",
        detail:
          "Every row on the accounting queue can now be acknowledged, " +
          "started, assigned to somebody, given a due date, or dismissed " +
          "with a reason. Nine filters read the queue the way people " +
          "actually ask for it \u2014 Mine, Unassigned, Overdue, Critical, " +
          "Reconciliation, Approvals, Period close, and Dismissed.",
        route: "/accounting",
      },
      {
        kind: "added",
        title: "Nobody can mark work done that the books still say is wrong",
        detail:
          "An item goes when its exception goes, not when somebody says so " +
          "\u2014 and when it goes, the note about who was working on it is " +
          "retired with it, so a dismissal in March cannot hide the same " +
          "failure in April. Anything blocking a period close cannot be " +
          "dismissed at all, no dismissal is accepted without a reason, and " +
          "two people working one queue can no longer overwrite each " +
          "other's decisions in silence.",
        route: "/accounting",
      },
    ],
  },
  {
    version: "1.54",
    date: "2026-08-21",
    headline: "Every import is on the record, and every one can be undone.",
    changes: [
      {
        kind: "added",
        title: "The chart of accounts, contacts and products tabs join the register",
        detail:
          "Every import tab now records what it brought in \u2014 the file, " +
          "who ran it, when, and how many records \u2014 and offers Undo, " +
          "the way transactions and invoices already did.",
        route: "/settings/import",
      },
      {
        kind: "added",
        title: "Undo removes what an import created, and says what it could not",
        detail:
          "Only records the import brought into existence are removed. " +
          "Anything it merely filled in is left alone: the values it " +
          "replaced were never kept, so there is nothing to put back and an " +
          "undo claiming otherwise would be inventing the past. A record " +
          "something else now uses \u2014 an account with a posted entry, a " +
          "customer named on an invoice \u2014 stays where it is and is " +
          "counted back, so the reader knows exactly what remains.",
        route: "/settings/import",
      },
    ],
  },
  {
    version: "1.53",
    date: "2026-08-21",
    headline: "Invoice imports are on the record, and can be taken back out.",
    changes: [
      {
        kind: "added",
        title: "The import register covers invoices, and undoes them",
        detail:
          "Importing invoices left no record: nobody could say afterwards " +
          "which file the drafts came from or take them back out. The " +
          "register the transactions tab already had now covers invoices " +
          "too, and Undo deletes the drafts that import raised — a " +
          "draft holds no number and has posted nothing, so removing it " +
          "leaves no trace and no gap. An invoice issued since the import " +
          "is left where it is and reported back, because it holds a number " +
          "and a journal entry and taking it out is a void, on the invoice " +
          "itself.",
        route: "/settings/import",
      },
      {
        kind: "added",
        title: "The register says who ran each import",
        detail:
          "It has recorded the person since the day it was built and never " +
          "showed them, so \"who imported this file\" was a question only a " +
          "database connection could answer. There is now a column for it.",
        route: "/settings/import",
      },
    ],
  },
  {
    version: "1.52",
    date: "2026-08-21",
    headline: "The invoice preview now checks the sales tax code too.",
    changes: [
      {
        kind: "fixed",
        title: "An unknown tax code was not reported until after importing",
        detail:
          "Yesterday's fix taught the preview to check the customer and the " +
          "income account, but not the sales tax code — the third thing " +
          "the import checks. A file of six invoices carrying a code the " +
          "company does not have previewed as six creates and raised none. " +
          "All three lookups now run before anything is imported, and when " +
          "no row survives them the panel says so outright: \"Nothing in " +
          "this file can be imported\", with the reason beside each document " +
          "and the Import button disabled.",
        route: "/settings/import",
      },
    ],
  },
  {
    version: "1.51",
    date: "2026-08-20",
    headline: "The template you download is a file that imports.",
    changes: [
      {
        kind: "fixed",
        title: "The invoice template named a customer nobody has",
        detail:
          "Download template produced a row naming \"Aurora Fine Jewelry\" as " +
          "its customer and \"CA-SJ\" as its sales tax code — neither of " +
          "which exists in any company — and described the invoice line " +
          "as \"Operating checking account\", an example that had leaked in " +
          "from the chart of accounts. Imported exactly as downloaded it " +
          "raised nothing at all. The template is now built from the " +
          "company's own records: a customer on file, an income account an " +
          "invoice line may credit, and a tax code that exists. Where a " +
          "company has no customers yet, the placeholder stays and the " +
          "guidance above it already says to bring customers across first.",
        route: "/settings/import",
      },
    ],
  },
  {
    version: "1.50",
    date: "2026-08-20",
    headline: "The import says what it will do, and what it did not do.",
    changes: [
      {
        kind: "fixed",
        title: "The invoice preview counted invoices it could not raise",
        detail:
          "\"See what will happen\" grouped the file into invoices and " +
          "called every one of them a create — without checking that " +
          "the customer is on file or that the income account exists, both " +
          "of which the import itself checks. A file naming one unknown " +
          "customer promised three invoices and raised one. The preview now " +
          "runs the same two lookups the import runs, so the count on " +
          "screen is the count that will exist, and each invoice it cannot " +
          "raise is listed with the reason before anything is imported.",
        route: "/settings/import",
      },
      {
        kind: "fixed",
        title: "Skipped records now say why they were skipped",
        detail:
          "The importer worked out exactly why each invoice was left out " +
          "— no customer of that name, no active income account " +
          "matching that column — and then threw the reasons away, " +
          "leaving the reader a bare \"2 skipped\". Those reasons now " +
          "reach the screen, named by invoice reference, so the file can be " +
          "corrected instead of guessed at.",
        route: "/settings/import",
      },
      {
        kind: "fixed",
        title: "A contact named twice in one file counted as two new contacts",
        detail:
          "An export sorted by transaction repeats a customer on every line " +
          "it appears in, and the preview compared each row only against " +
          "what was already on file — so five mentions of one customer " +
          "read as five new customers. The import has always created a " +
          "contact once and updated it thereafter; the preview now counts " +
          "it the same way, matching on the name ignoring case and spacing " +
          "as the import does. Customers, vendors, products and the chart " +
          "of accounts all count this way now.",
        route: "/settings/import",
      },
    ],
  },
  {
    version: "1.49",
    date: "2026-08-20",
    headline: "The accounting screen leads with your work, not with a chart.",
    changes: [
      {
        kind: "changed",
        title: "Accounting operations: work and controls come first",
        detail:
          "The accounting overview opened on four metric cards and a " +
          "twelve-month chart, and left the queue in a narrow rail below " +
          "the fold. It now opens on a one-line status strip — which " +
          "period, which day, which basis — then the priority work " +
          "queue and the control health rail side by side. Every queue row " +
          "says what it is, why it is there, what it is worth and the one " +
          "action that clears it; every control says what it checks, what " +
          "it found and when. Trends, journal mix and recent activity move " +
          "into a collapsed section at the end.",
        route: "/accounting",
      },
      {
        kind: "added",
        title: "A control that could not be checked says so",
        detail:
          "Each section of the page is now loaded on its own, so a slow " +
          "trend query can no longer leave an accountant with no queue and " +
          "no controls — it costs the trend and nothing else. And a " +
          "check that could not run is reported as not evaluated rather " +
          "than as passing: \"no exceptions\" and \"we could not look\" " +
          "are opposite answers, and the old page rendered them the same.",
        route: "/accounting",
      },
    ],
  },
  {
    version: "1.48",
    date: "2026-08-20",
    headline: "New-user passwords follow the Microsoft complexity standard.",
    changes: [
      {
        kind: "changed",
        title: "The initial password is held to the Microsoft standard",
        detail:
          "Creating a user now enforces the same complexity rules Active " +
          "Directory and Entra ID use: 8 to 256 characters, at least three " +
          "of the four kinds of character (uppercase, lowercase, number, " +
          "symbol), and — the rule the old policy lacked entirely " +
          "— the password must not contain the person's account name " +
          "or any part of their own name. The form and the server run the " +
          "one same check, and the form now states the requirements up " +
          "front instead of revealing them one rejection at a time.",
        route: "/settings/users",
      },
    ],
  },
  {
    version: "1.47",
    date: "2026-08-20",
    headline: "One company or many, the company menu works the same way.",
    changes: [
      {
        kind: "changed",
        title: "New company lives in the dropdown for everyone",
        detail:
          "An administrator with one company used to see a plain label with " +
          "a bare + icon beside it, while an administrator with several got " +
          "a dropdown with a proper New company entry inside — two " +
          "different interfaces for the same job, and the icon was easy to " +
          "miss. Anyone allowed to create a company now gets the dropdown, " +
          "however many companies they hold; the plain label remains for " +
          "single-company users who cannot create one, where a menu of one " +
          "choice would just be noise.",
        route: "/dashboard",
      },
    ],
  },
  {
    version: "1.46",
    date: "2026-08-20",
    headline: "A user you create can now actually open the company you created them in.",
    changes: [
      {
        kind: "fixed",
        title: "New users were born without company access",
        detail:
          "Creating a user in Settings recorded their role inside the " +
          "company but never granted the register membership that makes " +
          "the company visible to them at all — so a freshly created " +
          "colleague signed in to an app that said they belonged to no " +
          "company. Creation now writes both grants together, scoped to " +
          "the one company the administrator is signed into, and rolls the " +
          "whole account back if either half fails.",
        route: "/settings/users",
      },
    ],
  },
  {
    version: "1.45",
    date: "2026-08-20",
    headline: "What-If Analysis has its own tab in the Report Center.",
    changes: [
      {
        kind: "changed",
        title: "Analysis is its own group, not a card lost in Accounting",
        detail:
          "The What-If Analysis card sat among ten accounting reports, " +
          "which made it hard to find — reported the day it shipped. " +
          "The Report Center now has an Analysis tab of its own, holding " +
          "the what-if workspace and any analysis reports that join it " +
          "later.",
        route: "/reports",
      },
    ],
  },
  {
    version: "1.44",
    date: "2026-08-20",
    headline: "Try an adjustment without touching the books, and freeze what you saw.",
    changes: [
      {
        kind: "added",
        title: "What-If Analysis with frozen reports",
        detail:
          "A new workspace in the Report Center lays hypothetical, balanced " +
          "adjustments over the real Profit & Loss and Balance Sheet — " +
          "Actual, Adjustment, and Adjusted side by side, with the sheet " +
          "provably still balanced. Nothing ever posts to the ledger: the " +
          "one thing that can be kept is a frozen report, a write-once " +
          "photograph of the assumptions and the figures they produced, " +
          "recomputed on the server at the moment of freezing. Frozen " +
          "reports are listed on the same screen, can be reopened exactly " +
          "as captured, can lend their assumptions back to the workspace, " +
          "and can be archived by staff.",
        route: "/reports/analysis",
      },
    ],
  },
  {
    version: "1.43",
    date: "2026-08-20",
    headline: "User actions live behind one tidy menu.",
    changes: [
      {
        kind: "changed",
        title: "Suspend, Reactivate, and Offboard moved into one ⋯ menu",
        detail:
          "Each user row used to spread its actions as coloured text links " +
          "— a different pair per status, so no two rows lined up and " +
          "Offboard sat mid-sentence in red. Every row now shows one small " +
          "⋯ button opening a menu, with Offboard set apart at the " +
          "bottom in red. The same arrangement Bills and Payments use.",
        route: "/settings/users",
      },
    ],
  },
  {
    version: "1.42",
    date: "2026-08-20",
    headline: "Search and status filters reach the purchasing and credit screens.",
    changes: [
      {
        kind: "added",
        title: "Expenses, Purchase Orders, and Items are searchable",
        detail:
          "Expenses gained a search box (number, vendor, memo) and a " +
          "Posted/Void filter; Purchase Orders gained a search box beside " +
          "the status filter it already had; Items can be searched by code, " +
          "name, or description and narrowed by what an item is used for " +
          "(Sales, Purchase, Inventory) and by Active status. The count " +
          "beside the controls always states how many rows survived.",
        route: "/expenses",
      },
      {
        kind: "added",
        title: "Credit memos and vendor credits show who they belong to",
        detail:
          "Both screens gained the same search box and status filter as the " +
          "rest of the app — and a column they had been missing: the " +
          "customer on a credit memo, the vendor on a vendor credit. Until " +
          "now a list of three credits gave no way to tell whose they were " +
          "without opening each one. Both lists also page like every other " +
          "register instead of running to any length.",
        route: "/credit-memos",
      },
      {
        kind: "fixed",
        title: "A voided credit shows a red tag again",
        detail:
          "The colour map for credit statuses spelt the status \"voided\" " +
          "while the database spells it \"void\", so a voided credit memo " +
          "or vendor credit wore a grey tag as if the status were unknown. " +
          "The map is now typed against the status list itself, so a " +
          "misspelt entry cannot compile.",
        route: "/vendor-credits",
      },
    ],
  },
  {
    version: "1.41",
    date: "2026-08-19",
    headline: "The Bills actions column is one tidy menu instead of a row of coloured links.",
    changes: [
      {
        kind: "changed",
        title: "Bill actions live behind one ⋯ menu",
        detail:
          "Each bill used to spread up to five coloured text links across " +
          "the row — a different set per status, so no two rows lined up " +
          "and Void sat mid-sentence in red. Every row now shows the " +
          "paperclip, a Post button while the bill is still a draft, and " +
          "one ⋯ menu holding the rest — Payments, Write off, Register " +
          "asset, and Void set apart at the bottom in red. The same " +
          "arrangement Payments already uses, so the two screens read the " +
          "same way.",
        route: "/bills",
      },
    ],
  },
  {
    version: "1.40",
    date: "2026-08-19",
    headline: "Invoices, Bills and Payments can be searched — and filtered to the money that needs chasing.",
    changes: [
      {
        kind: "added",
        title: "Search and an Overdue filter on Invoices",
        detail:
          "Search by number or customer, filter by status — and \"Overdue\" " +
          "shows exactly the invoices still owed money past their due " +
          "date, by the same rule the dashboard's work queue uses. Due " +
          "today counts as due, not late.",
        route: "/invoices",
      },
      {
        kind: "added",
        title: "The same on Bills, including the vendor's own reference",
        detail:
          "Search covers the bill number, the vendor, and the vendor's " +
          "reference — the string in your hand when a vendor calls about " +
          "an invoice of theirs. Overdue filters to what is still unpaid " +
          "past its due date.",
        route: "/bills",
      },
      {
        kind: "added",
        title: "Search and a status filter on Payments",
        detail:
          "Search by number, customer or reference. The status filter " +
          "leads with Unapplied — a receipt still carrying money that has " +
          "not been applied to an invoice is work someone has not " +
          "finished.",
        route: "/payments",
      },
    ],
  },
  {
    version: "1.39",
    date: "2026-08-19",
    headline: "Dark mode stops flashing light, and four smaller things sit where they should.",
    changes: [
      {
        kind: "fixed",
        title: "Reloading no longer flashes the light theme at you",
        detail:
          "With dark chosen, a reload or a company switch arrived light and " +
          "turned dark once the page caught up — seconds, on a heavy " +
          "screen. Your choice now travels with the request, so the very " +
          "first thing the server sends is already in your theme.",
        route: "/dashboard",
      },
      {
        kind: "fixed",
        title: "The Banking filter bar keeps one shape on every company",
        detail:
          "On a company with more buttons — or with match suggestions " +
          "waiting — the actions wrapped onto a third line, so two " +
          "companies got two different bars. The suggestions note moved up " +
          "beside the account filters where there is room, and the search " +
          "box now gives back width before the row breaks.",
        route: "/banking",
      },
      {
        kind: "fixed",
        title: "The Match column can no longer be squeezed into a broken pile",
        detail:
          "Dragged narrow enough, the Match column stacked its tag, " +
          "description and buttons into an unreadable column of fragments. " +
          "It now stops at a width its content actually fits, and a " +
          "too-narrow width remembered from before this rule is corrected " +
          "the next time the page opens.",
        route: "/banking",
      },
      {
        kind: "fixed",
        title: "Rows per page works on Chart of Accounts — and seven more screens",
        detail:
          "Picking 50 or 100 rows a page moved the dropdown and nothing " +
          "else. Chart of Accounts was reported; the same defect sat on " +
          "every screen that never mentions paging at all — Bills, " +
          "Expenses, Items, Purchase Orders and others — and one fix in " +
          "the shared table covers them all.",
        route: "/accounts",
      },
    ],
  },
  {
    version: "1.38",
    date: "2026-08-19",
    headline: "Search comes to Customers and Vendors, the feedback queue reads properly, and the tab gets the One Book mark.",
    changes: [
      {
        kind: "added",
        title: "Search and filters on Customers",
        detail:
          "One search box that looks everywhere you might remember a " +
          "customer by — name, contact person, email, phone, city — beside " +
          "a credit-status filter and an active filter. The credit filter " +
          "only offers statuses the register actually contains, and it " +
          "reads the same computed status the Credit status column shows.",
        route: "/customers",
      },
      {
        kind: "added",
        title: "The same search on Vendors",
        detail:
          "Name, email or phone, with the active filter beside it. Both " +
          "registers share one definition of what a search matches, so " +
          "they cannot drift apart.",
        route: "/vendors",
      },
      {
        kind: "changed",
        title: "The feedback queue is readable at a glance",
        detail:
          "What happened is held to a fixed width and wraps, cut after a " +
          "few lines with a \"more\" control for the full report — one " +
          "long report no longer decides how wide the whole table is. " +
          "Filed shows the date with the exact time on hover, and the " +
          "other columns gave back the room they were not using. The " +
          "Move to buttons are coloured by where they send a report: " +
          "green to resolve, red to decline, gold back to review — the " +
          "same gold the My Reports screen already uses for a report " +
          "under review.",
        route: "/settings/feedback",
      },
      {
        kind: "changed",
        title: "The browser tab shows the One Book mark",
        detail:
          "The tab icon is now the same teal 1B block as the sidebar, " +
          "replacing the framework's default icon.",
        route: "/dashboard",
      },
    ],
  },
  {
    version: "1.37",
    date: "2026-08-19",
    headline: "Company Settings reads properly again, and the three sample companies are gone.",
    changes: [
      {
        kind: "fixed",
        title: "Company Settings was breaking its own values apart",
        detail:
          "The settings were laid out in two columns with the label beside " +
          "the value, and the labels here are long — \"Employer " +
          "Identification Number\" is twenty-nine characters. That left the " +
          "values almost no room, so they wrapped inside themselves: the " +
          "masked EIN came out one digit per line, the time zone split as " +
          "\"America/New_Yo\" and \"rk\". Each label now sits above its " +
          "value, and the inventory policy — which is several paragraphs of " +
          "accounting standard, not a one-line fact — has its own place " +
          "below rather than a cell in the grid.",
        route: "/settings/company",
      },
      {
        kind: "changed",
        title: "The three sample companies were removed",
        detail:
          "North Star Bridal, Harbor Gems Trading and Cascade Precious " +
          "Metals were demonstration books and are gone from the company " +
          "switcher. Your own companies are untouched.",
        route: "/settings/companies",
      },
    ],
  },
  {
    version: "1.36",
    date: "2026-08-19",
    headline: "The dark navigation is readable, and the theme control is one button instead of three.",
    changes: [
      {
        kind: "fixed",
        title: "The sidebar menu was too dim to read in dark",
        detail:
          "Every menu item that was not the page you were on came out a " +
          "dark grey on a near-black sidebar. The sidebar is dark in both " +
          "themes, so its text should never have changed with the theme in " +
          "the first place; it now reads the same in dark as it always has " +
          "in light.",
        route: "/dashboard",
      },
      {
        kind: "changed",
        title: "The theme control is one button",
        detail:
          "It was three buttons sitting permanently in the top bar, which " +
          "was already carrying the company switcher, search, New " +
          "transaction, approvals and your account. It is now a single " +
          "icon showing the theme you are in — a sun or a moon — that " +
          "opens the three choices when you click it, with a line " +
          "separating it from the controls beside it.",
        route: "/dashboard",
      },
    ],
  },
  {
    version: "1.35",
    date: "2026-08-19",
    headline: "One Book now has a dark theme, and follows your computer unless you tell it otherwise.",
    changes: [
      {
        kind: "added",
        title: "A dark theme for the whole app",
        detail:
          "Three buttons at the top right: light, dark, or match your " +
          "computer. Matching your computer is the default and it keeps " +
          "matching — if your machine turns dark in the evening, so does " +
          "One Book. Choose light or dark yourself and that choice wins " +
          "until you change it, on this computer. The page never flashes " +
          "white on its way to dark, whichever you pick.",
        route: "/dashboard",
      },
      {
        kind: "changed",
        title: "Every colour in the app now comes from one place",
        detail:
          "Nothing you should notice, and the reason the dark theme is " +
          "possible at all: the app's colours were spread across 309 " +
          "hand-written values in two stylesheets and are now defined once " +
          "each. The light theme was held to exactly what it looked like " +
          "before, screen by screen, with one deliberate exception — 19 " +
          "shades that differed by a byte or two and not to the eye were " +
          "collapsed onto the colour they were imitating.",
        route: "/dashboard",
      },
    ],
  },
  {
    version: "1.34",
    date: "2026-08-17",
    headline:
      "Every company's books are snapshotted on a schedule, and a snapshot can be restored into a new company that proves itself.",
    changes: [
      {
        kind: "added",
        title: "Backups",
        detail:
          "Settings gained a Backups screen: a nightly snapshot of this " +
          "company's books, taken automatically and kept for thirty " +
          "changes. A night the books did not move is recorded as Skipped " +
          "rather than stored again. Each stored snapshot can be downloaded " +
          "as the same portable archive the export button produces. " +
          "Attachments — document scans and other uploaded files — are " +
          "listed in a snapshot but their contents are not part of it.",
        route: "/settings/backups",
      },
      {
        kind: "added",
        title: "Restore a snapshot as a new company",
        detail:
          "A stored snapshot can be loaded into a brand-new company beside " +
          "the running books — nothing in the source company changes. When " +
          "the restore finishes, the copy's trial balance, receivables, " +
          "payables and journal line count are checked against the " +
          "snapshot's own figures, and any difference is named rather than " +
          "summarized. The copy carries vendor tax profiles — taxpayer " +
          "identification numbers included — the same as every other table " +
          "in the books, so it is a company like any other and deserves the " +
          "same care over who can open it. The person who runs the restore " +
          "is the copy's only user; the snapshot's user list and role " +
          "assignments are deliberately not carried over.",
        route: "/settings/backups",
      },
      {
        kind: "fixed",
        title:
          "A large export could repeat or drop a row; two exports of the same books now come back identical",
        detail:
          "Company data export — the same reader a Backups snapshot runs — " +
          "reads a big table a page at a time, and without a fixed reading " +
          "order Postgres does not promise page two agrees with page one: a " +
          "table past a thousand rows could have a row repeated or a row " +
          "left out without either export saying so. Every exported table " +
          "now has a declared order, so a paged read is complete, and " +
          "exporting the same books twice — nothing changed in between — " +
          "gives back two identical files. That sameness is what lets a " +
          "Backups snapshot prove a restore came back whole.",
        route: "/settings/company",
      },
      {
        kind: "added",
        title: "A snapshot now carries the transactions import register",
        detail:
          "The general-ledger and bank-transaction import register is part " +
          "of the company export and every Backups snapshot from now on, " +
          "the same as every other table in the books.",
        route: "/settings/backups",
      },
      {
        kind: "fixed",
        title: "Restoring a snapshot taken before this could fail on its bank transactions",
        detail:
          "A bank transaction that names which import brought it in could " +
          "point at an import record the snapshot never carried, and the " +
          "restore refused the whole company over it. A restore now sets " +
          "that link null when its snapshot predates it, and says so on the " +
          "result — which rows, which link, and why — rather than either " +
          "failing the restore or dropping the loss without a word.",
        route: "/settings/backups",
      },
    ],
  },
  {
    version: "1.33",
    date: "2026-08-18",
    headline: "Bank Transactions: the search box suggests as you type, and the filter bar is laid out in two clear rows.",
    changes: [
      {
        kind: "added",
        title: "The search box suggests what is actually there",
        detail:
          "Start typing and a list drops down of descriptions and " +
          "references that really are in the list you are looking at, each " +
          "with the number of lines behind it. Pick one and it fills the " +
          "box. Nothing is ever suggested that would leave you with an " +
          "empty table, because the suggestions come from the lines already " +
          "narrowed by the account, status and posted-to filters. " +
          "Descriptions shared by several lines come first — those are the " +
          "ones that narrow anything; a wire description carries its own " +
          "date and time and belongs to one line only.",
        route: "/banking",
      },
      {
        kind: "changed",
        title: "The filter bar is two rows instead of three ragged ones",
        detail:
          "Which lines you are looking at — account, status, posted to — is " +
          "the first row. Finding one within them is the second: search, " +
          "and an Amount button holding the exact and min/max boxes that " +
          "used to sit out in the open. The Amount button carries a small " +
          "count when it is filtering. The result count no longer floats in " +
          "the middle of the bar, and the whole thing is shorter than it " +
          "was.",
        route: "/banking",
      },
    ],
  },
  {
    version: "1.32",
    date: "2026-08-18",
    headline: "The Documents & Attachments heading no longer breaks apart on a long bank description.",
    changes: [
      {
        kind: "fixed",
        title: "A long transaction description broke the attachments heading",
        detail:
          "Opening the paperclip on a bank line whose description is a full " +
          "wire message left the heading in pieces — the words " +
          '"Documents", "&" and "Attachments" split across three lines with ' +
          "the transaction text printed over the top of them. The " +
          "description now sits on its own line under the heading, cut to " +
          "the width of the panel, and hovering it shows the whole thing. " +
          "This affects every screen with a paperclip, not only Banking.",
        route: "/banking",
      },
    ],
  },
  {
    version: "1.31",
    date: "2026-08-18",
    headline: "The General Ledger report now has the same draggable column edges as Bank Transactions.",
    changes: [
      {
        kind: "added",
        title: "Resize the General Ledger columns",
        detail:
          "Drag the line between two column headings to make a column wider " +
          "or narrower — Memo especially, which holds the whole bank " +
          "description and used to take whatever room was left after the " +
          "other six columns. Narrow it and Debit, Credit and the running " +
          "balance come into view instead of sitting off the right-hand " +
          "edge. Widen it and the report scrolls sideways so you can read a " +
          "long memo in full. Only the column you drag changes width; the " +
          "others stay exactly where they were. Your widths are remembered " +
          "on this computer.",
        route: "/reports/general-ledger",
      },
    ],
  },
  {
    version: "1.30",
    date: "2026-08-18",
    headline: "A bank transaction delete that fails now leaves the books untouched.",
    changes: [
      {
        kind: "fixed",
        title: "Deleting a categorized bank transaction is now all or nothing",
        detail:
          "Deleting a categorized line does two things: it voids the journal " +
          "entry the categorizing posted, then removes the line. Until now " +
          "those were two separate steps, and if the second was refused — a " +
          "closed period, someone else editing the same line at that moment " +
          "— the first had already happened: the entry stayed voided and the " +
          "line came back as awaiting review. The message said so and asked " +
          "you to press Delete again, but the books had still moved after a " +
          "delete that failed. Both steps now happen together, so a refusal " +
          "leaves the entry posted and the line exactly where it was. " +
          "Nothing changes when the delete succeeds, and every refusal still " +
          "names its own reason.",
        route: "/banking",
      },
    ],
  },
  {
    version: "1.29",
    date: "2026-08-18",
    headline: "Drag the edge of a column heading on Bank Transactions to make that column narrower or wider.",
    changes: [
      {
        kind: "added",
        title: "Resize a Bank Transactions column, the way a spreadsheet does",
        detail:
          "Put the pointer on the line between two column headings and it " +
          "turns into a resize cursor; drag it left or right and only that " +
          "column changes width. Description is the one this is for — it " +
          "used to stretch to fit the longest bank description in the " +
          "account, which pushed Amount, Category and Status off the right " +
          "of the screen. Narrow it and they come back: the table itself " +
          "gets narrower, so there is less to scroll past, not just a " +
          "smaller column. Your widths are remembered on this computer and " +
          "are still there the next time you sign in. Dragging the heading " +
          "itself still moves the column, as it did before — the edge " +
          "resizes, the middle moves.",
        route: "/banking",
      },
      {
        kind: "changed",
        title: "Long descriptions and references are now cut to their column",
        detail:
          "A description or a reference longer than its column ends in an " +
          "ellipsis, and hovering shows the whole thing. Before this, a " +
          "36-character payment reference wrapped onto three lines and made " +
          "every row in the table taller.",
        route: "/banking",
      },
    ],
  },
  {
    version: "1.28",
    date: "2026-08-17",
    headline: "Drag a column header on Bank Transactions to put it wherever you can see it.",
    changes: [
      {
        kind: "added",
        title: "Drag and drop to reorder Bank Transactions columns",
        detail:
          "Press and drag any column heading — Date, Description, Account " +
          "source, Reference, Amount, Category, Match, or Status — to put " +
          "it next to whatever you are comparing it against, the way a " +
          "spreadsheet does. Every row's data moves with its column, so an " +
          "amount can never land under the wrong heading. The " +
          "row-selection checkbox and the Delete/attachment buttons at the " +
          "right edge cannot be dragged and cannot be dropped on — only " +
          "the eight data columns reorder. The order lasts for the " +
          "current session only and resets the next time you sign in.",
        route: "/banking",
      },
    ],
  },
  {
    version: "1.27",
    date: "2026-08-17",
    headline: "Delete now works on a categorized Bank Transaction, not only an unreviewed one.",
    changes: [
      {
        kind: "changed",
        title: "Delete a categorized bank transaction",
        detail:
          "Correction to a same-day decision: Delete used to appear only on " +
          "a line still awaiting review, because categorizing posts a " +
          "journal entry and a posted line could not be removed. On a " +
          "company where every line had already been categorized, that " +
          "left no row with a Delete button at all. Delete now appears on " +
          "every row; on a categorized line it voids the journal entry " +
          "categorizing it posted, then deletes the line — one confirmed " +
          "click, with both effects named before anything happens and the " +
          "entry's own number when one is known. Where the books genuinely " +
          "refuse — a closed period, a line settled against an invoice or " +
          "bill, a line matched by a transactions import or by something " +
          "else — the button stays visible but disabled, with the real " +
          "reason in its tooltip instead of a hidden control or a generic " +
          "failure after the click.",
        route: "/banking",
      },
    ],
  },
  {
    version: "1.26",
    date: "2026-08-17",
    headline: "Select transactions on Bank Transactions and set their Category or Account all at once.",
    changes: [
      {
        kind: "added",
        title: "Select bank transactions and batch-assign Category or Account",
        detail:
          "A checkbox on each row and a Select all in the header (Select " +
          "all covers the current page after filters, not every page). With " +
          "one or more rows selected, Set Category and Set Account post the " +
          "same account against every selected line that is still awaiting " +
          "review. A row already matched or settled is left untouched and " +
          "counted separately — the confirmation states how many rows will " +
          "change and how many will be skipped and why before anything " +
          "saves, and the result afterward names successes, failures, and " +
          "skips, with the real reason behind each failure rather than a " +
          "generic error.",
        route: "/banking",
      },
    ],
  },
  {
    version: "1.25",
    date: "2026-08-17",
    headline:
      "The page-size bug fixed on Bank Transactions last release was also hiding on nine other screens — now fixed there too.",
    changes: [
      {
        kind: "fixed",
        title: "The page size you chose on the General Ledger report was ignored",
        detail:
          "Same bug as Bank Transactions in 1.23, on the report where a long " +
          "run of activity matters most: picking 100 rows a page moved the " +
          "dropdown but the table kept showing 50. All the size-changer " +
          "choices now take effect.",
        route: "/reports/general-ledger",
      },
      {
        kind: "fixed",
        title: "The page size you chose on Fixed Assets was ignored",
        detail:
          "Both the asset register and the depreciation-schedule dialog you " +
          "open from it kept the dropdown and the table out of sync the same " +
          "way Bank Transactions did.",
        route: "/fixed-assets",
      },
      {
        kind: "fixed",
        title: "The page size you chose on the Fixed Assets report was ignored",
        detail: "Both the asset register and the depreciation views on this report.",
        route: "/reports/fixed-assets",
      },
      {
        kind: "fixed",
        title: "The page size you chose on Recurring was ignored",
        detail: "Both the schedule list and its occurrence history below it.",
        route: "/recurring",
      },
      {
        kind: "fixed",
        title: "The page size you chose on the Transactions report was ignored",
        route: "/reports/transactions",
      },
      {
        kind: "fixed",
        title: "The page size you chose on Pay Bills was ignored",
        route: "/pay-bills",
      },
      {
        kind: "fixed",
        title: "The page size you chose on the Audit Trail was ignored",
        route: "/settings/audit",
      },
      {
        kind: "fixed",
        title: "The page size you chose on Approvals was ignored",
        detail: "The Decided list, which is the one that grows.",
        route: "/approvals",
      },
      {
        kind: "fixed",
        title: "The page size you chose on Payments was ignored",
        route: "/payments",
      },
    ],
  },
  {
    version: "1.24",
    date: "2026-08-17",
    headline: "Bank Transactions and the General Ledger can now be searched by keyword and filtered by amount.",
    changes: [
      {
        kind: "added",
        title: "Search and amount filters on Bank Transactions",
        detail:
          "A search box and three amount fields — Exact amount, Min amount, " +
          "and Max amount — sit beside the account, status, and posted-to " +
          "filters. Search matches Description and Reference. The amount " +
          "fields match a transaction's size regardless of whether it was " +
          "money in or money out — typing 1250 finds a $1,250.00 line " +
          "whichever direction it moved, the same way the amount reads on a " +
          "printed statement. All four filters combine, and clearing them " +
          "returns the list to what it showed before.",
        route: "/banking",
      },
      {
        kind: "added",
        title: "Search and amount filters on the General Ledger report",
        detail:
          "The same search and amount filters are now available when " +
          "reviewing an account's activity: search matches Entry number, " +
          "Memo, and Source, and the amount fields match whichever of Debit " +
          "or Credit a line carries. Filtering only changes which lines are " +
          "shown — the Opening, Closing, and each line's running balance " +
          "stay exactly as posted.",
        route: "/reports/general-ledger",
      },
    ],
  },
  {
    version: "1.23",
    date: "2026-08-17",
    headline: "Choosing 100 rows a page on Bank Transactions now actually shows 100 rows.",
    changes: [
      {
        kind: "fixed",
        title: "The page size you chose on Bank Transactions was ignored",
        detail:
          "Picking 50 or 100 rows a page moved the dropdown but left the " +
          "table showing 25 — the size you picked was thrown away on the " +
          "next redraw. All three sizes now take effect, the page count " +
          "recalculates, and if the size you picked would leave you past the " +
          "last page, you land on the last valid page instead of an empty " +
          "one.",
        route: "/banking",
      },
    ],
  },
  {
    version: "1.22",
    date: "2026-08-17",
    headline: "The dashboard could fail to load; that is fixed.",
    changes: [
      {
        kind: "fixed",
        title: "The dashboard could crash instead of loading",
        detail:
          "The income and expense trend chart could fail to render for a " +
          "company whose six-, three-, or twelve-month window landed on " +
          "certain totals, taking the whole dashboard down with it — the " +
          "page showed its \"could not load\" screen instead of your numbers. " +
          "The chart's axis labels are fixed; nothing about your figures was " +
          "ever wrong.",
        route: "/dashboard",
      },
    ],
  },
  {
    version: "1.21",
    date: "2026-08-15",
    headline:
      "The Profit and Loss can be read one month or one quarter at a time, and each line can show its share of income.",
    changes: [
      {
        kind: "added",
        title: "Profit and Loss columns by month or by quarter",
        detail:
          "Profit and loss columns now offers By month and By quarter beside " +
          "One period and Two periods, laying the range out with one column per " +
          "period and a Total at the right — the way a month that lost money, " +
          "or a cost that has been climbing all year, actually shows up. Only " +
          "the first and last column are ever partial, when the range picked " +
          "does not start or end on a period boundary; every column between " +
          "them is a whole month or quarter. A range that would need more than " +
          "24 columns is refused rather than fetched — the screen says how " +
          "many columns it would be and offers to narrow the range or show it " +
          "by quarter instead, and never switches that for you on its own.",
        route: "/reports",
      },
      {
        kind: "added",
        title: "% of Income on the Profit and Loss",
        detail:
          "A switch beside the column choice adds each line's share of that " +
          "column's Total Income — Other Income is not part of it, which the " +
          "column's tooltip says. It is on by default for one or two periods " +
          "and off by default for a month-by-month or quarter-by-quarter view, " +
          "where a percent beside every column would double an already wide " +
          "table, but it is never disabled there: turn it on and it stays on. " +
          "The Total column's percentage is worked out from the Total column's " +
          "own income, not averaged from the periods beside it — averaging " +
          "percentages across columns of different sizes is not the same " +
          "number as the percentage of the total, and would have been wrong. " +
          "The exported file carries the same percentages the screen shows.",
        route: "/reports",
      },
      {
        kind: "fixed",
        title: "The Balance Sheet Trend's exported figures were 100 times too large",
        detail:
          "Its PDF and Excel export skipped the conversion from the ledger's " +
          "internal cents to dollars, so every figure in the file read 100 " +
          "times the real balance — $1,000 exported as $100,000. The on-screen " +
          "table was correct the entire time, which is exactly why nothing " +
          "gave it away. If you have already sent one of these exported files " +
          "to a bank, an accountant, or anyone else, resend it — the export is " +
          "now correct.",
        route: "/reports",
      },
      {
        kind: "fixed",
        title: "AR and AP Aging summary exports were also 100 times too large",
        detail:
          "The same missing conversion was hiding in the aging summary " +
          "grid's export: every party's column and the Total column both came " +
          "out 100 times the real balance, on both the AR Aging and AP Aging " +
          "pages. The on-screen grid was correct throughout. Resend any aging " +
          "summary file already sent out.",
        route: "/reports/ar-aging",
      },
      {
        kind: "fixed",
        title: "General Ledger Posting export was 100 times too large",
        detail:
          "The same bug, one more place it was hiding: the Amount column in " +
          "the General Ledger Posting export skipped the same conversion the " +
          "on-screen table applied. Resend any exported file from this report; " +
          "the screen itself was never wrong.",
        route: "/reports/gl-posting",
      },
      {
        kind: "fixed",
        title: "Transaction List export no longer assumes every currency has two decimal places",
        detail:
          "The Transaction List export divided every amount by a fixed 100 " +
          "instead of by the company's own currency scale. That happened to " +
          "read correctly for a two-decimal currency like USD, but would have " +
          "silently misreported a currency with a different number of decimal " +
          "places — VND, for one, uses none. Nothing to resend for a " +
          "USD company; caught and fixed alongside the others above.",
        route: "/reports/transactions",
      },
    ],
  },
  {
    version: "1.20",
    date: "2026-08-15",
    headline:
      "The journal reaches every entry and says when it cannot, a long note no longer pushes the buttons off the screen, and a re-imported file stops losing rows.",
    changes: [
      {
        kind: "fixed",
        title: "Importing the same file again no longer drops rows without saying so",
        detail:
          "The check for what had already been brought across only read the "
          + "first thousand bank lines, and reported nothing when it stopped "
          + "there. Anything past that was offered again, refused on the way in, "
          + "and left out of the books — the screen promising a number of rows "
          + "and fewer arriving. If you have imported the same file twice, it is "
          + "worth checking the account totals against where they came from.",
        route: "/settings/import",
      },
      {
        kind: "fixed",
        title: "Journal Entries can reach an entry from any year, and says how many it is not showing",
        detail:
          "The list read the newest thousand entries and behaved as though that "
          + "were all of them, so an entry from an earlier year could not be "
          + "found however far you paged. It now says \"showing the 1,000 most "
          + "recent of 7,533\" when it is holding back, and a date range beside "
          + "the New Journal Entry button narrows the list to reach the rest.",
        route: "/journal",
      },
      {
        kind: "changed",
        title: "A report column is headed with the period it covers",
        detail:
          "Profit and loss columns said Current and Prior, which tells you only "
          + "which came first. They now carry the period itself — 2024, Aug 2026, "
          + "Q1 2026 — so the figures can be read without holding the dates from "
          + "the subtitle in your head, and a printed page still says what it is. "
          + "The exported file takes the same headings.",
        route: "/reports",
      },
      {
        kind: "fixed",
        title: "A long note no longer pushes the buttons off the side of the screen",
        detail:
          "A memo, a description or a reason has no length limit, and one long "
          + "enough was deciding how wide its whole table had to be — leaving the "
          + "amounts on the general ledger, and the Reverse button on Journal "
          + "Entries, reachable only by scrolling sideways on a page that gives "
          + "no sign it scrolls. Those columns are now cut to fit; hover to read "
          + "the whole of one. The same is done on approvals, stock movements, "
          + "users, vendor tax history and the purchase order screens.",
        route: "/journal",
      },
    ],
  },
  {
    version: "1.19",
    date: "2026-08-15",
    headline:
      "A report can be read on its own now, the general ledger fits the page, and a comparison covers the period it says it does.",
    changes: [
      {
        kind: "fixed",
        title: "A comparison covers the period named at the top of it",
        detail:
          "The prior column was worked out by counting back the same number of "
          + "days, which is not the same as the period before. Comparing 2024 "
          + "reached back into 2022, because 2024 is a leap year and the count "
          + "ran a day past the start of 2023. Comparing 2025 began the prior "
          + "column on 2 January, so anything posted on New Year's Day was "
          + "missing from it. A month is now compared with the month before, a "
          + "quarter with the quarter before and a year with the year before. "
          + "Figures in a comparison column will change, because they were "
          + "wrong.",
        route: "/reports",
      },
      {
        kind: "added",
        title: "A balance sheet or profit and loss on its own, with no comparison",
        detail:
          "Both reports offer One period beside the column choices. The prior "
          + "column and the two variance columns go with it, the heading drops "
          + "the word Comparison, and the exported file matches what is on "
          + "screen. Two periods is still what you get unless you ask "
          + "otherwise, so a link somebody saved still shows what it showed.",
        route: "/reports",
      },
      {
        kind: "fixed",
        title: "The general ledger keeps its amounts on the screen",
        detail:
          "Debit, Credit and Running sat off the right-hand edge, reachable "
          + "only by a scrollbar at the foot of a page thousands of lines long, "
          + "and zooming out did not help. A bank memo carries the whole wire "
          + "description, and it was deciding how wide the table had to be. The "
          + "memo is now cut to its column and the amounts stay where they can "
          + "be read.",
        route: "/reports/general-ledger",
      },
      {
        kind: "added",
        title: "Hover a memo to read all of it, and the ledger turns pages",
        detail:
          "The full memo opens beside the pointer, wrapped so a long wire "
          + "description is readable. The ledger now shows fifty lines to a "
          + "page with the count beside it, rather than every line at once. The "
          + "running balance is worked out over the whole date range, so it "
          + "carries on from page to page rather than starting again.",
        route: "/reports/general-ledger",
      },
    ],
  },
  {
    version: "1.18",
    date: "2026-08-13",
    headline: "There is now a page that says whether One Book is working, so nobody has to ring and ask.",
    changes: [
      {
        kind: "added",
        title: "A page at /status that answers: is it One Book, or is it me",
        detail:
          "Open it and it says whether the database and the sign-in service are "
          + "answering. It works while signed out and while One Book itself is "
          + "having trouble, because those are the moments you would look. "
          + "Until now the only way to find out was to telephone somebody.",
        // No route: the changelog's route check only knows the pages inside the
        // main application, and this one deliberately sits outside it so it can
        // still load when the rest cannot.
      },
    ],
  },
  {
    version: "1.17",
    date: "2026-08-11",
    headline: "An overdue total no longer relies on being red, and the sidebar shows what you are pointing at.",
    changes: [
      {
        kind: "changed",
        title: "An overdue total carries a warning mark, not only a red figure",
        detail:
          "The overdue figures on Pay Bills, the cash flow forecast and the customer credit "
          + "report now show a warning mark beside the amount. A figure that is only red says "
          + "nothing to a reader who cannot pick that red out, and nothing at all once the "
          + "page is printed.",
        route: "/pay-bills",
      },
      {
        kind: "fixed",
        title: "The sidebar shows which item the pointer is on",
        detail:
          "The highlight under the pointer was very nearly the same shade as the sidebar "
          + "behind it, so on most screens there was nothing to see. It is clearly lighter now.",
        route: "/dashboard",
      },
      {
        kind: "changed",
        title: "A few greys, reds and greens shifted by a shade",
        detail:
          "Colour is now set in one place instead of being written out screen by screen, "
          + "which had left three different reds and four different greens all meaning the "
          + "same thing. Nothing moved and nothing reads differently — a handful of shades "
          + "are a step lighter or darker, most visibly on table column headings.",
      },
    ],
  },
  {
    version: "1.16",
    date: "2026-08-08",
    headline: "Typing a word finds the account even when your chart calls it something else.",
    changes: [
      {
        kind: "added",
        title: "The account search understands words that mean the same thing",
        detail:
          "Type “wages” and it finds “Payroll Liabilities”; type “fee” and it finds “Bank "
          + "Service Charges”. A chart imported from another product uses that product’s "
          + "wording, and nobody tries three spellings before deciding the search is broken. "
          + "When a word other than the one you typed found the account, the list says which.",
        route: "/banking",
      },
      {
        kind: "added",
        title: "The list says what each account is, and which side it sits on",
        detail:
          "Every suggestion now shows its type and whether it is a debit or a credit account, "
          + "so you can see what choosing it will do before you choose it.",
        route: "/banking",
      },
      {
        kind: "changed",
        title: "The closest answer comes first",
        detail:
          "An exact account code beats everything — it can only mean one account. Then the "
          + "chart’s own wording, then a word that means the same. Typing “sales” reaches Sales "
          + "Revenue before Sales Tax Payable.",
        route: "/banking",
      },
    ],
  },
  {
    version: "1.15",
    date: "2026-08-08",
    headline: "Categorising a bank line now means posting it, and the column says what was posted.",
    changes: [
      {
        kind: "changed",
        title: "The Category column names an account, and choosing one posts to the ledger",
        detail:
          "It used to hold a free-form label — a word you had to invent first, saved beside the "
          + "line and posted nowhere. Nobody had invented one, so it was an empty dropdown and "
          + "there was no way to categorise anything. Type a word now and every account whose "
          + "code or name contains it is offered; choosing one posts the entry, and the line "
          + "becomes matched.",
        route: "/banking",
      },
      {
        kind: "fixed",
        title: "A line already in the books is not asked to be categorised again",
        detail:
          "“Uncategorized” sat beside “Matched” on lines that were already posted. Each now "
          + "shows the account its entry went to, and its entry number. A line settled against "
          + "an invoice says so rather than offering a control that would refuse.",
        route: "/banking",
      },
      {
        kind: "added",
        title: "Change what a line was categorised as",
        detail:
          "Change voids the entry and hands the line back to the review queue, so a wrong "
          + "account is a correction rather than something to live with. Only entries this "
          + "column made — an import batch and an invoice settlement own their own.",
        route: "/banking",
      },
      {
        kind: "changed",
        title: "Filter the queue by the account lines were posted to",
        detail:
          "The old filter listed labels nobody had made. It now lists the accounts these lines "
          + "actually went to, and “Not categorised yet” finds the ones still awaiting review.",
        route: "/banking",
      },
    ],
  },
  {
    version: "1.14",
    date: "2026-08-08",
    headline: "Check how a chart of accounts file's types were read before the import settles them.",
    changes: [
      {
        kind: "added",
        title: "Review the account types before the import is finalised",
        detail:
          "Importing a chart of accounts translates each type word — QuickBooks writes “Other "
          + "Current Asset”, and which One Book type that becomes decides where the money sits "
          + "on the balance sheet for every transaction afterwards. The preview now lists each "
          + "word in your file with what it was read as and how many accounts carry it, and lets "
          + "you change any of them. Grouped by word, because ninety-five accounts are usually a "
          + "dozen words.",
        route: "/settings/import",
      },
      {
        kind: "changed",
        title: "A type nothing here matches is offered a choice rather than only refused",
        detail:
          "It was reported row by row as “no equivalent here — map it by hand”, which meant "
          + "editing the file. You can now say what it means in the same panel.",
        route: "/settings/import",
      },
    ],
  },
  {
    version: "1.13",
    date: "2026-08-08",
    headline: "Scanning an uploaded document looks in the company you are working in.",
    changes: [
      {
        kind: "fixed",
        title: "A document uploaded outside the first company is scanned straight away again",
        detail:
          "The scan that runs on upload was looking for the file in the first company’s books "
          + "whichever company you were in, so outside it the file sat unscanned until the "
          + "overnight job caught up — and the Rescan button failed outright. Both now look "
          + "where the file actually is.",
      },
    ],
  },
  {
    version: "1.12",
    date: "2026-08-08",
    headline: "A QuickBooks account list reads correctly, and the ledger tab answers a missing account where it finds it.",
    changes: [
      {
        kind: "fixed",
        title: "A QuickBooks chart of accounts no longer reads the number as the name",
        detail:
          "“Account #” was being matched to the account name, leaving the code column empty "
          + "— on the first file most migrations start with. The “#” is now read as the word "
          + "“number”, so the code lands in the code column and the name in the name column.",
        route: "/settings/import",
      },
      {
        kind: "added",
        title: "The general ledger tab offers the same picker the transactions tab does",
        detail:
          "It listed the account names it could not find and sent you to another screen to create "
          + "them. It now lets you point each name at an account you already have, or create it "
          + "there with the type you choose — which is the only remedy available when the file "
          + "is a customer’s export you cannot edit.",
        route: "/settings/import",
      },
    ],
  },
  {
    version: "1.11",
    date: "2026-08-08",
    headline: "You can see which rows an import leaves out, and check the money before it posts.",
    changes: [
      {
        kind: "added",
        title: "Download the rows an import will leave out",
        detail:
          "The preview said “100 row(s) will be left out” and stopped there. There is now a "
          + "button beside that count: it writes a CSV with your file’s own columns, the line "
          + "number, and the reason each row was left out — so it opens beside the original and "
          + "can be corrected against it.",
        route: "/settings/import",
      },
      {
        kind: "fixed",
        title: "A row is reported by its line in the file",
        detail:
          "The preview said “Row 543” for what a spreadsheet shows as line 544, because it "
          + "counted rows it had parsed rather than lines in the file — and drifted further "
          + "after every blank line. It now names the line you would scroll to.",
        route: "/settings/import",
      },
      {
        kind: "added",
        title: "Money in and money out, not only the net",
        detail:
          "A transactions preview now shows both, and so does the box that asks you to confirm. A "
          + "single net figure hides a sign column read the wrong way round; two figures do not. "
          + "If every row in a file moves money the same way, it says so before you import.",
        route: "/settings/import",
      },
    ],
  },
  {
    version: "1.10",
    date: "2026-08-08",
    headline: "An imported chart of accounts is classified the way a hand-typed one always was.",
    changes: [
      {
        kind: "fixed",
        title: "Imported accounts no longer arrive unclassified",
        detail:
          "An account you type in gets its cash-flow role from its type. One arriving through an "
          + "import did not — so a chart brought across from Wave landed with 54 of its 95 "
          + "accounts unclassified, and an unclassified account holds the Cash Flow Statement in "
          + "review. The import now applies the same answer, and says how many it set.",
        route: "/settings/import",
      },
      {
        kind: "added",
        title: "Classify the accounts an earlier import left behind",
        detail:
          "Chart of accounts offers to fix charts imported before that change. It shows exactly "
          + "what it will set before it sets anything, never touches an account somebody has "
          + "already classified, and leaves generic current assets and liabilities alone — "
          + "whether a loan is operating or financing is a policy, not a default.",
        route: "/accounts",
      },
      {
        kind: "changed",
        title: "An imported bank account is given the kind its name states",
        detail:
          "A bank account called “Northern Savings” arrives as a savings account rather than "
          + "as “unclassified” on the bank setup screen. Only what the name plainly settles; "
          + "anything else is still left for you.",
        route: "/accounts",
      },
    ],
  },
  {
    version: "1.9",
    date: "2026-08-08",
    headline: "The import says what it needs the moment it reads your file, and lets you answer it there.",
    changes: [
      {
        kind: "added",
        title: "A pre-flight check, before you agree a single column",
        detail:
          "Choose a file and the screen immediately says what this company is missing: which "
          + "account names it cannot find, and which banks have no record under Banking. Both "
          + "used to appear as red panels under the preview, after seven columns had been "
          + "mapped — the same complaint was raised twice, once for each.",
        route: "/settings/import",
      },
      {
        kind: "added",
        title: "Point a name in the file at an account you already have",
        detail:
          "Every unresolved name gets a picker. Choose the account it means and the import reads "
          + "it that way — no editing the file, which matters when the file is a customer's "
          + "export you are not allowed to change. It is also the answer when a name belongs to "
          + "two accounts: say which, rather than deactivating one of them.",
        route: "/settings/import",
      },
      {
        kind: "added",
        title: "Create an account, or declare a bank, without leaving the screen",
        detail:
          "If the name really is an account nobody has yet, create it here — you choose the type, "
          + "because a transaction row cannot tell anyone what kind of account it is. A bank the "
          + "file uses can be added to Banking in the same place, instead of eight trips to "
          + "another screen and back.",
        route: "/settings/import",
      },
    ],
  },
  {
    version: "1.8",
    date: "2026-08-08",
    headline: "Switching an account off now settles which of two same-named accounts an import means.",
    changes: [
      {
        kind: "fixed",
        title: "Making a duplicate account inactive now unblocks the import",
        detail:
          "An import refuses a name that two accounts answer to, and told you to write the "
          + "account code in the file. That is no help when the file is a customer's export you "
          + "cannot edit — so people did the sensible thing and made the duplicate inactive in "
          + "the chart of accounts. Nothing happened: only archived accounts were being left out "
          + "of the search. One live account of that name is now taken as the answer.",
        route: "/settings/import",
      },
      {
        kind: "changed",
        title: "The refusal names both ways out",
        detail:
          "Write the code in the file, or set the account you do not use to Inactive. It used to "
          + "offer only the first, which is the one you cannot always do.",
        route: "/settings/import",
      },
    ],
  },
  {
    version: "1.7",
    date: "2026-08-08",
    headline: "A statement import can be taken back, and a stray bank line can be deleted.",
    changes: [
      {
        kind: "added",
        title: "Undo a statement import",
        detail:
          "Banking now lists the statements imported into this company, and offers Undo beside "
          + "each one. It removes every line that import brought in. There was no way back "
          + "before: a statement import posts nothing to the ledger, so there was no entry to "
          + "void and no button of any kind — importing a file into the wrong bank account "
          + "meant asking somebody to clear it out of the database.",
        route: "/banking",
      },
      {
        kind: "added",
        title: "Delete a single bank transaction",
        detail:
          "A line that should never have been there can be removed on its own, with a reason "
          + "that is kept in the audit log.",
        route: "/banking",
      },
      {
        kind: "changed",
        title: "Neither will remove a line the ledger points at",
        detail:
          "Once a bank line has been matched, an entry cites it, and deleting it would leave "
          + "that entry pointing at a transaction that no longer exists. Undo says how many "
          + "lines are matched and stays shut until they are unmatched, rather than failing "
          + "when pressed.",
        route: "/banking",
      },
    ],
  },
  {
    version: "1.6",
    date: "2026-08-07",
    headline: "A transactions import is recorded, can be undone, and does what its preview said.",
    changes: [
      {
        kind: "added",
        title: "Transactions imports are recorded, and can be undone",
        detail:
          "Every import now appears in a list under the preview — the file, how many rows, over " +
          "what dates and by whom — with an Undo beside it, the same as the general ledger has " +
          "had. Undo voids the entries it posted and removes its bank lines, which frees the " +
          "file to be imported again once it is corrected. Reversing one used to mean asking " +
          "somebody to clear it out of the database by hand.",
        route: "/settings/import",
      },
      {
        kind: "fixed",
        title: "Two identical rows in one file are both imported",
        detail:
          "A bank can charge the same fee twice on the same day, and the second row was being " +
          "dropped without a word — the preview promised 1,467 rows and 1,466 arrived. Both are " +
          "kept now, and both are still recognised if the file is loaded again.",
        route: "/settings/import",
      },
      {
        kind: "fixed",
        title: "The transactions import no longer claims it posts nothing",
        detail:
          "The box that asks you to confirm said “Lists only. Nothing is posted to the ledger.” " +
          "That was true of the other tabs and untrue of this one: every row posts an entry. It " +
          "now says so.",
        route: "/settings/import",
      },
      {
        kind: "fixed",
        title: "A green preview no longer turns into a refusal at import time",
        detail:
          "The preview screen and the import were each working out for themselves which account " +
          "a name referred to, and on a chart holding two accounts with the same name they " +
          "reached different answers — so the preview passed and the import then failed on an " +
          "account it had never looked at. There is one answer now, and the screen reads it.",
        route: "/settings/import",
      },
      {
        kind: "changed",
        title: "A name that belongs to two accounts is refused rather than picked",
        detail:
          "A chart brought over from another system can easily hold both “1000 Cash on Hand” and " +
          "“140 Cash on Hand”. Which one a row means is a question only you can answer, so the " +
          "import stops and names both, instead of choosing one — and which one it chose used to " +
          "decide whether the money landed in a bank account or a current asset.",
        route: "/settings/import",
      },
      {
        kind: "fixed",
        title: "The advice about account codes now shows a form that works",
        detail:
          "The warning suggested writing “1000 Cash on Hand”, which the chart does not recognise. " +
          "It now shows the two forms that do: the code on its own, or the code and name joined " +
          "by a spaced hyphen.",
        route: "/settings/import",
      },
    ],
  },
  {
    version: "1.5",
    date: "2026-08-07",
    headline: "The guide walks through a transactions import too, step by step.",
    changes: [
      {
        kind: "added",
        title: "A guided walk-through for importing transactions",
        detail:
          "Open Guide on the import screen and read “Bring across a list of transactions you " +
          "have already categorized”. It starts with what has to exist before you begin, and " +
          "shows a picture of each step — the same shape as the general ledger walk-through.",
        route: "/settings/import",
      },
      {
        kind: "changed",
        title: "The assistant's briefing no longer grows without limit",
        detail:
          "A screen with several workflows was starting to carry more context than it should in " +
          "front of every question. It is now budgeted, and says plainly when there is more in " +
          "the Guide than it listed.",
      },
    ],
  },
  {
    version: "1.4",
    date: "2026-08-07",
    headline: "The import screen says what is actually wrong with a file.",
    changes: [
      {
        kind: "fixed",
        title: "A row with no money is no longer called a problem",
        detail:
          "A waived fee is written as 0.00. The screen used to list every one of them in red and " +
          "tell you to map a column you had already mapped — 100 of them on one file, when " +
          "only one row was genuinely wrong. They are now counted on their own and left out " +
          "quietly.",
        route: "/settings/import",
      },
      {
        kind: "fixed",
        title: "An account name is read the same way everywhere",
        detail:
          "Wave writes “Payroll – Salary & Wages” with an en dash. The " +
          "transactions tab compared it letter for letter and refused a file the import itself " +
          "would have accepted.",
        route: "/settings/import",
      },
      {
        kind: "fixed",
        title: "The total on the transactions tab is called what it is",
        detail:
          "It reads “Net of these transactions”. It was labelled “Opening " +
          "balances in the file”, which made a perfectly ordinary net look like a balance " +
          "nobody recognised.",
        route: "/settings/import",
      },
      {
        kind: "changed",
        title: "Every tab says what has to exist before you start",
        detail:
          "The chart of accounts, the bank accounts, and whether re-importing is safe — " +
          "said before you map a column rather than discovered as a red panel afterwards.",
        route: "/settings/import",
      },
      {
        kind: "changed",
        title: "Fewer warnings over a file that is in the right place",
        detail:
          "A categorized export no longer triggers “this file may not belong in this tab” " +
          "on the tab that reads it, and the note about saved reports only appears before a file " +
          "is chosen.",
        route: "/settings/import",
      },
      {
        kind: "added",
        title: "A warning when a name means two different accounts",
        detail:
          "This chart holds two accounts called Cash on Hand and two called Cost of Goods Sold. " +
          "A file naming one of them is asking for either, so the screen says so and suggests " +
          "using the account code.",
        route: "/settings/import",
      },
      {
        kind: "changed",
        title: "An account that is not a bank is told apart from one Banking has not seen",
        detail:
          "Only one of those can be fixed under Banking. The other needs the account's type " +
          "changed, and saying which saves a trip to a screen that would never list it.",
        route: "/settings/import",
      },
    ],
  },
  {
    version: "1.3",
    date: "2026-08-07",
    headline: "Delete a payment outright, not only void it.",
    changes: [
      {
        kind: "added",
        title: "Delete a payment",
        detail:
          "In the ⋯ menu on Payments. Voiding keeps the receipt and its details; deleting " +
          "removes it. It is voided first, so the invoices it paid get their balances back and " +
          "every rule that refuses a void refuses this too — a refund taken out of it, a " +
          "matched bank line, a closed period. Administrators only, and it asks why.",
        route: "/payments",
      },
      {
        kind: "changed",
        title: "A deleted receipt still leaves a trail",
        detail:
          "Its number is written to the document number report so the sequence still adds up, " +
          "and the audit log keeps what was deleted and who deleted it.",
        route: "/reports/number-sequence",
      },
    ],
  },
  {
    version: "1.2",
    date: "2026-08-07",
    headline: "Narrow the transaction list to what you are actually reviewing.",
    changes: [
      {
        kind: "added",
        title: "Filters on the transaction list",
        detail:
          "By customer or vendor, by account, by document type, and by any words in the " +
          "description or the number. The figures across the top and the PDF and Excel exports " +
          "all follow what you have filtered to.",
        route: "/reports/transactions",
      },
      {
        kind: "changed",
        title: "Filtering by account finds split transactions too",
        detail:
          "An entry touching several accounts shows as “— Split —” in the " +
          "Account Type column. Filtering by an account still finds it, because the filter " +
          "looks at every line of the entry rather than at that label.",
        route: "/reports/transactions",
      },
    ],
  },
  {
    version: "1.1",
    date: "2026-08-07",
    headline: "Bring a company's books across from QuickBooks or Wave, and keep the reports.",
    changes: [
      {
        kind: "added",
        title: "A General ledger tab that reads a whole export in one go",
        detail:
          "An Account Transactions report from Wave holds every account already. Drop the file " +
          "in and One Book posts one journal entry per date, or only the closing balances if " +
          "that is all you want. An import can be undone from the same tab.",
        route: "/settings/import",
      },
      {
        kind: "added",
        title: "A Transactions tab for a categorized export",
        detail:
          "For a file where each row already names both the bank and the account it belongs " +
          "to. Each row becomes one entry and one matched bank line, so connecting a bank feed " +
          "later cannot count the same money twice.",
        route: "/settings/import",
      },
      {
        kind: "added",
        title: "Saved Reports: keep a report from another system",
        detail:
          "A Profit and Loss or a bank statement you only want to keep a copy of. Saved " +
          "reports are stored as they arrived and affect no balance at all.",
        route: "/reports/saved",
      },
      {
        kind: "added",
        title: "Create a company without leaving the application",
        route: "/settings/companies",
      },
      {
        kind: "added",
        title: "A category of your own on a bank transaction",
        detail: "A free-text label for sorting the list. It does not post anything.",
        route: "/banking",
      },
      {
        kind: "changed",
        title: "The guide now shows a picture of every import step",
        detail:
          "Open Guide and read \"Bring a company's books across\". It starts with what to " +
          "settle before you begin, because parts of an import cannot be undone once a period " +
          "is closed.",
      },
      {
        kind: "changed",
        title: "The Companies list no longer shows the key and the schema",
        detail: "They are how the system addresses a company, not anything to act on.",
        route: "/settings/companies",
      },
      {
        kind: "fixed",
        title: "A feedback screenshot is stored again",
        detail:
          "A report filed from any company but the first lost its screenshot without saying " +
          "so. Screenshots taken before this release could not be recovered.",
      },
      {
        kind: "fixed",
        title: "Correcting a company's name now reaches the company switcher",
        detail:
          "The name was held in two places and only one of them changed, so the books and the " +
          "top of the screen disagreed.",
        route: "/settings/company",
      },
    ],
  },
  {
    version: "1.0",
    date: "2026-08-04",
    headline: "The first release: a double-entry ledger with the documents that post to it.",
    changes: [
      {
        kind: "added",
        title: "Sales, purchases, banking, inventory, payroll taxes and the reports over them",
        detail:
          "Every figure comes from the ledger, control accounts reconcile to their subledgers, " +
          "and a period can be closed against those checks.",
      },
    ],
  },
];

export const APP_VERSION = RELEASES[0].version;

export { currentVersionName, LEGACY_VERSION_NAMES, versionLabel } from "./version-name";

/**
 * Compare two versions by their parts.
 *
 * `"1.10" < "1.9"` is true of strings and false of releases. Getting this wrong
 * would quietly stop the panel appearing, and the day it happened nobody would
 * think to look here.
 */
export function compareVersions(a: string, b: string): number {
  const left = a.split(".").map((part) => Number.parseInt(part, 10) || 0);
  const right = b.split(".").map((part) => Number.parseInt(part, 10) || 0);
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i++) {
    const difference = (left[i] ?? 0) - (right[i] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

/**
 * The releases a reader has not seen yet.
 *
 * A version we do not publish tells us nothing about what they have read, so
 * they are shown everything rather than nothing — the cost of being wrong that
 * way is a minute of reading.
 */
export function releasesSince(stored: string | null): Release[] {
  if (!stored) return RELEASES;
  const seen = currentVersionName(stored);
  if (!RELEASES.some((release) => release.version === seen)) return RELEASES;
  return RELEASES.filter((release) => compareVersions(release.version, seen) > 0);
}
