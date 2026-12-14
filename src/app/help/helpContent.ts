/**
 * "How this works" — one short tutorial per screen, keyed by route path.
 *
 * Every text is written twice: English, and simple business Gujarati. Button and tab names stay
 * exactly as they appear on screen (in “quotes”), in both languages, so the reader can find them.
 * Words the shop floor already says in English (Order, Invoice, Stock, Payroll) are not translated.
 *
 * Adding a screen: add its route to nav.ts and an entry here. The help drawer finds the entry by
 * the longest matching path, so /subcontracting/rejection wins over /subcontracting.
 */

export type Lang = 'en' | 'gu';

/** One text in both languages. */
export interface L { en: string; gu: string }

export interface HelpEntry {
  title: L;
  /** One line: what the screen is for. */
  purpose: L;
  /** The main job on the screen, as 3–5 numbered steps. */
  steps: L[];
  tip: L;
  /** Routes of related modules. */
  connects: string[];
}

const t = (en: string, gu: string): L => ({ en, gu });

/** Fixed labels of the help drawer itself. */
export const HELP_UI = {
  heading: t('How this works', 'આ કેવી રીતે કામ કરે છે'),
  purpose: t('What it is for', 'શેના માટે છે'),
  steps: t('Steps', 'પગલાં'),
  tip: t('Tip', 'ટીપ'),
  connects: t('Connects to', 'જોડાયેલા મોડ્યુલ'),
  tour: t('Take the tour', 'ટૂર જુઓ'),
  tourHint: t('A two-minute walk through the main areas.', 'મુખ્ય વિભાગોની બે મિનિટની ઝલક.'),
  ai: t('Built with AI', 'AI સાથે બનેલું'),
  aiHint: t('Where AI is used in this product.', 'આ પ્રોડક્ટમાં AI ક્યાં વપરાય છે.'),
  none: t('There is no guide for this screen yet.', 'આ સ્ક્રીન માટે હજી માર્ગદર્શન નથી.'),
  hint: t('New here? See how this screen works.', 'પહેલી વાર? આ સ્ક્રીન કેવી રીતે કામ કરે છે તે જુઓ.'),
  hintOpen: t('Show me', 'બતાવો'),
  hintOff: t('Do not show tips', 'ટીપ્સ ન બતાવો'),
} as const;

export const HELP: Record<string, HelpEntry> = {
  /* -------------------------------- Overview -------------------------------- */
  '/dashboard': {
    title: t('Dashboard', 'Dashboard (ડેશબોર્ડ)'),
    purpose: t(
      'One screen for today’s sales, money to collect, stock, production and attendance.',
      'આજનું વેચાણ, લેવાના બાકી પૈસા, Stock, પ્રોડક્શન અને હાજરી — બધું એક જ સ્ક્રીન પર.',
    ),
    steps: [
      t('Start the day here: the cards show sales, money owed to you, low stock and who has come in.',
        'દિવસની શરૂઆત અહીંથી કરો: કાર્ડમાં વેચાણ, લેવાના બાકી પૈસા, ઓછો Stock અને આજે કોણ આવ્યું તે દેખાય છે.'),
      t('Use the quick buttons in the top band — “New order”, “New purchase”, “Send to job work”, “Receive payment”, “Mark attendance” — to go straight to that work.',
        'ઉપરની પટ્ટીના ઝડપી બટન — “New order”, “New purchase”, “Send to job work”, “Receive payment”, “Mark attendance” — દબાવીને સીધા તે કામ પર જાઓ.'),
      t('In “Sales & orders”, switch between “30 days” and “12 months” to compare.',
        '“Sales & orders” માં “30 days” અને “12 months” બદલીને સરખામણી કરો.'),
      t('Press “Updated …” at the right of the top band to refresh the numbers.',
        'આંકડા તાજા કરવા ઉપરની પટ્ટીમાં જમણી બાજુ “Updated …” દબાવો.'),
    ],
    tip: t(
      'Look at “Money owed to you” and “Low stock” every morning — they tell you whom to call and what to buy.',
      'રોજ સવારે “Money owed to you” અને “Low stock” જુઓ — કોને ફોન કરવો અને શું ખરીદવું તે તરત ખબર પડશે.',
    ),
    connects: ['/orders', '/payments', '/stock', '/subcontracting', '/hr/attendance'],
  },

  /* ---------------------------------- Sales --------------------------------- */
  '/parties': {
    title: t('Parties', 'Parties (પાર્ટી)'),
    purpose: t(
      'Your customers, with what each one owes on GST bills and in cash.',
      'તમારા ગ્રાહકો (પાર્ટી), અને દરેકનું GST બિલ તથા કેશનું બાકી.',
    ),
    steps: [
      t('Press “Add party”.', '“Add party” દબાવો.'),
      t('Type the “Party name” and the opening billed and cash balance, then press “Save”.',
        '“Party name” અને શરૂઆતનું billed તથા cash બાકી લખો, પછી “Save” દબાવો.'),
      t('Click a party in the list to see its invoices and balances.',
        'લિસ્ટમાં પાર્ટી પર ક્લિક કરો — તેના Invoice અને બાકી રકમ દેખાશે.'),
      t('Press “Statement PDF” to download the statement and send it to the party.',
        '“Statement PDF” દબાવીને સ્ટેટમેન્ટ ડાઉનલોડ કરો અને પાર્ટીને મોકલો.'),
    ],
    tip: t(
      'Add a party once; it then appears in Orders, Invoices, Payments and Cashflow.',
      'પાર્ટી એક જ વાર ઉમેરો; પછી તે Orders, Invoices, Payments અને Cashflow માં આપોઆપ દેખાશે.',
    ),
    connects: ['/orders', '/invoices', '/payments', '/cashflow'],
  },
  '/crm': {
    title: t('CRM', 'CRM (ઇન્ક્વાયરી)'),
    purpose: t(
      'Follow every enquiry from the first call to a won deal, with follow-up dates.',
      'પહેલા ફોનથી લઈને સોદો પાકો થાય ત્યાં સુધી દરેક ઇન્ક્વાયરી પર નજર, ફોલો-અપની તારીખ સાથે.',
    ),
    steps: [
      t('Press “Add lead” and fill Company, Contact person, Product interest, Deal value and Stage; then “Save”.',
        '“Add lead” દબાવો અને Company, Contact person, Product interest, Deal value અને Stage ભરો; પછી “Save”.'),
      t('In the “Board” view, use the arrows on a card to move it to the next or previous stage.',
        '“Board” વ્યૂમાં કાર્ડ પરના તીર (arrow) થી તેને આગળના કે પાછળના Stage માં ખસેડો.'),
      t('Fill “Next follow-up”; the ones that are due show under “Follow-ups due”.',
        '“Next follow-up” તારીખ ભરો; જેનો સમય થઈ ગયો હોય તે “Follow-ups due” માં દેખાશે.'),
      t('Switch to “List” to search and sort; “Export” downloads the leads.',
        'શોધવા અને ગોઠવવા “List” પર જાઓ; “Export” થી બધી leads ડાઉનલોડ થશે.'),
    ],
    tip: t(
      'Never leave “Next follow-up” empty — that is what keeps an enquiry from being forgotten.',
      '“Next follow-up” ક્યારેય ખાલી ન રાખો — તેનાથી જ કોઈ ઇન્ક્વાયરી ભુલાતી નથી.',
    ),
    connects: ['/parties', '/orders'],
  },
  '/orders': {
    title: t('Orders', 'Orders (ઓર્ડર)'),
    purpose: t(
      'Take sales orders, mark them ready and dispatch them from stock.',
      'સેલ્સ Order લો, તૈયાર થાય ત્યારે માર્ક કરો અને Stock માંથી ડિસ્પેચ કરો.',
    ),
    steps: [
      t('Press “New order” and choose the Party, Unit, Order date and Delivery date.',
        '“New order” દબાવો અને Party, Unit, Order date અને Delivery date પસંદ કરો.'),
      t('Press “Add line” for each product with its quantity and rate, then “Create order”.',
        'દરેક પ્રોડક્ટ માટે “Add line” દબાવી જથ્થો અને ભાવ લખો, પછી “Create order”.'),
      t('When the goods are ready, open the order (eye icon) and press “Mark ready”.',
        'માલ તૈયાર થાય ત્યારે Order ખોલો (આંખનું આઇકન) અને “Mark ready” દબાવો.'),
      t('Press “Dispatch”, choose the stock item for each line and confirm — stock goes down by itself.',
        '“Dispatch” દબાવો, દરેક લાઇન માટે Stock આઇટમ પસંદ કરી કન્ફર્મ કરો — Stock આપોઆપ ઘટશે.'),
      t('Dispatched by mistake? “Revoke dispatch” puts the stock back.',
        'ભૂલથી ડિસ્પેચ થયું? “Revoke dispatch” થી Stock પાછો આવી જશે.'),
    ],
    tip: t(
      'Use the “All units / Unit 1 / Unit 2” tabs and the status filter to see only what you need.',
      '“All units / Unit 1 / Unit 2” ટેબ અને status ફિલ્ટરથી ફક્ત જોઈતા Order જુઓ.',
    ),
    connects: ['/parties', '/stock', '/invoices', '/payments'],
  },
  '/invoices': {
    title: t('Invoices', 'Invoices (બિલ)'),
    purpose: t(
      'GST bills and cash bills, made automatically from orders.',
      'GST બિલ અને કેશ બિલ — Order પરથી આપોઆપ બને છે.',
    ),
    steps: [
      t('You do not type invoices: they come here from Orders on their own.',
        'Invoice ટાઇપ કરવાની જરૂર નથી: તે Orders પરથી આપોઆપ અહીં આવે છે.'),
      t('Switch between “GST bills” and “Cash bills”, and between the unit tabs.',
        '“GST bills” અને “Cash bills” વચ્ચે, તથા Unit ટેબ વચ્ચે બદલો.'),
      t('Use the download icon on a row to get the PDF for printing or sending.',
        'પ્રિન્ટ કરવા કે મોકલવા માટે લાઇન પરના ડાઉનલોડ આઇકનથી PDF લો.'),
      t('When an invoice is settled, press the tick icon (“Mark completed”); press it again to reopen.',
        'Invoice પૂરું થાય ત્યારે ટિકનું આઇકન (“Mark completed”) દબાવો; ફરી દબાવશો તો પાછું ખૂલશે.'),
    ],
    tip: t(
      'Search by party name or invoice number to find a bill quickly.',
      'બિલ ઝડપથી શોધવા પાર્ટીનું નામ કે Invoice નંબર લખો.',
    ),
    connects: ['/orders', '/payments', '/parties'],
  },
  '/export-invoices': {
    title: t('Export invoices', 'Export invoices (એક્સપોર્ટ બિલ)'),
    purpose: t(
      'One entry makes three documents: Export Invoice, Commercial Invoice and Packing List.',
      'એક જ એન્ટ્રીથી ત્રણ ડૉક્યુમેન્ટ બને: Export Invoice, Commercial Invoice અને Packing List.',
    ),
    steps: [
      t('Press “Create invoice”.', '“Create invoice” દબાવો.'),
      t('Fill the Exporter, the Importer (Bill To and Ship To) and the invoice details; choose “USD $” or “EURO €” and the exchange rate.',
        'Exporter, Importer (Bill To અને Ship To) અને Invoice ની વિગતો ભરો; “USD $” કે “EURO €” અને exchange rate પસંદ કરો.'),
      t('Press “Add item” for each part: Part no., Description, HS code, quantity, cartons and weights.',
        'દરેક પાર્ટ માટે “Add item” દબાવો: Part no., Description, HS code, જથ્થો, કાર્ટન અને વજન.'),
      t('Press “Save & download 3 PDFs” — or “Save” to finish it later.',
        '“Save & download 3 PDFs” દબાવો — અથવા પછી પૂરું કરવું હોય તો “Save”.'),
      t('Later, download any one document again from the “PDF” column of the list.',
        'પછીથી લિસ્ટની “PDF” કૉલમમાંથી કોઈ પણ ડૉક્યુમેન્ટ ફરી ડાઉનલોડ કરી શકાય.'),
    ],
    tip: t(
      'Check the LUT / ARN no., IEC code and bank details once before sending papers to the buyer.',
      'ખરીદનારને કાગળ મોકલતા પહેલાં LUT / ARN no., IEC code અને બેંકની વિગતો એક વાર તપાસી લો.',
    ),
    connects: ['/packing', '/item-master', '/invoices'],
  },
  '/payments': {
    title: t('Payments', 'Payments (ઉઘરાણી)'),
    purpose: t(
      'See what customers owe, record money received and remind those who are late.',
      'ગ્રાહકો પાસે કેટલા બાકી છે તે જુઓ, આવેલા પૈસા નોંધો અને મોડું કરનારને રિમાઇન્ડર આપો.',
    ),
    steps: [
      t('“By order” lists every bill with its due date and balance; “Overdue”, “Due soon” and “Upcoming” show the urgency.',
        '“By order” માં દરેક બિલ તેની due date અને બાકી સાથે દેખાય; “Overdue”, “Due soon” અને “Upcoming” થી તાકીદ સમજાય.'),
      t('When money comes, press “Receive” on that row, enter the amount and date, then “Save”.',
        'પૈસા આવે ત્યારે તે લાઇન પર “Receive” દબાવો, રકમ અને તારીખ લખો, પછી “Save”.'),
      t('The bell icon is “Send reminder”; the date then shows under “Last reminder”.',
        'ઘંટડીનું આઇકન એટલે “Send reminder”; પછી તારીખ “Last reminder” માં દેખાશે.'),
      t('“By party” shows the total outstanding per party: open one, then “Receive GST” or “Receive cash”; “Ledger PDF” downloads the ledger.',
        '“By party” માં દરેક પાર્ટીનું કુલ બાકી દેખાય: પાર્ટી ખોલો, પછી “Receive GST” કે “Receive cash”; “Ledger PDF” થી ખાતું ડાઉનલોડ થશે.'),
    ],
    tip: t(
      'Work on the “Overdue” rows first — that is money already late.',
      'પહેલાં “Overdue” વાળી લાઇન પર કામ કરો — તે પૈસા પહેલેથી મોડા છે.',
    ),
    connects: ['/invoices', '/parties', '/cashflow'],
  },
  '/bills/purchase': {
    title: t('Purchase bills', 'Purchase bills (ખરીદી બિલ)'),
    purpose: t(
      'Purchase bills from seller parties with item, size, weight and price.',
      'વેચનાર પાર્ટીના ખરીદી બિલ — આઇટમ, સાઇઝ, વજન અને ભાવ સાથે.',
    ),
    steps: [
      t('Press “Add purchase bill”.', '“Add purchase bill” દબાવો.'),
      t('Pick the seller party and enter the “Party chitthi no.”, “Chitthi date” and bill date.',
        'વેચનાર પાર્ટી પસંદ કરો અને “Party chitthi no.”, “Chitthi date” તથા બિલની તારીખ લખો.'),
      t('Press “Add item” for each line: Item, Size, Quantity, the element (count × gm each) and the rates.',
        'દરેક લાઇન માટે “Add item” દબાવો: Item, Size, Quantity, element (નંગ × ગ્રામ) અને ભાવ.'),
      t('Press “Save bill”.', '“Save bill” દબાવો.'),
      t('For a party statement, press “Download statement”, choose the party and the From–To dates.',
        'પાર્ટીનું સ્ટેટમેન્ટ જોઈએ તો “Download statement” દબાવો, પાર્ટી અને From–To તારીખ પસંદ કરો.'),
    ],
    tip: t(
      'Filter by party or search by bill or size; “Clear filters” shows everything again.',
      'પાર્ટી પ્રમાણે ફિલ્ટર કરો અથવા બિલ કે સાઇઝથી શોધો; “Clear filters” થી ફરી બધું દેખાશે.',
    ),
    connects: ['/bills/sales', '/item-master', '/purchase'],
  },
  '/bills/sales': {
    title: t('Sales bills', 'Sales bills (વેચાણ બિલ)'),
    purpose: t(
      'Sales bills that show the metal (aavak) and labour (javak) side of every line.',
      'વેચાણ બિલ, જેમાં દરેક લાઇનનો ધાતુ (આવક) અને મજૂરી (જાવક) ભાગ અલગ દેખાય છે.',
    ),
    steps: [
      t('Press “Add sales bill”.', '“Add sales bill” દબાવો.'),
      t('Pick the buyer party and enter the chitthi number and dates.',
        'ખરીદનાર પાર્ટી પસંદ કરો અને ચિઠ્ઠી નંબર તથા તારીખ લખો.'),
      t('Press “Add item” for each line: Item, Size, Quantity, the element, and the scrap and labour rates.',
        'દરેક લાઇન માટે “Add item” દબાવો: Item, Size, Quantity, element, અને scrap તથા મજૂરીનો ભાવ.'),
      t('Press “Save bill”; the cards on top add up Aavak (metal) and Javak (labour).',
        '“Save bill” દબાવો; ઉપરના કાર્ડમાં Aavak (ધાતુ) અને Javak (મજૂરી) નો સરવાળો દેખાશે.'),
      t('“Download statement” gives a party-wise PDF for the dates you choose.',
        '“Download statement” થી પસંદ કરેલી તારીખો માટે પાર્ટી પ્રમાણે PDF મળશે.'),
    ],
    tip: t(
      'Keep item sizes and labour rates right in Item master — bills are easier to fill and check.',
      'Item master માં સાઇઝ અને મજૂરીના ભાવ સાચા રાખો — બિલ ભરવું અને તપાસવું સહેલું થશે.',
    ),
    connects: ['/bills/purchase', '/item-master', '/client-management'],
  },

  /* -------------------------------- Inventory ------------------------------- */
  '/stock': {
    title: t('Stock', 'Stock (તૈયાર માલ)'),
    purpose: t(
      'Finished goods in both units, by weight and pieces, with a low-stock warning.',
      'બંને Unit નો તૈયાર માલ — વજન અને નંગ પ્રમાણે, ઓછા Stock ની ચેતવણી સાથે.',
    ),
    steps: [
      t('Press “Add stock”, choose the product, category and unit, enter the quantity and price, then “Save”.',
        '“Add stock” દબાવો, પ્રોડક્ટ, કેટેગરી અને Unit પસંદ કરો, જથ્થો અને ભાવ લખો, પછી “Save”.'),
      t('Use the unit tabs to see Unit 1 or Unit 2 only.',
        'ફક્ત Unit 1 કે Unit 2 જોવા Unit ટેબ વાપરો.'),
      t('The pencil corrects an item after a physical count; the bin deletes it.',
        'ગણતરી પછી સુધારો કરવા પેન્સિલ આઇકન; કાઢી નાખવા ડબ્બા (delete) આઇકન.'),
      t('The “Low stock” card counts the items that need refilling.',
        '“Low stock” કાર્ડ બતાવે છે કે કેટલી આઇટમ ફરી ભરવાની છે.'),
    ],
    tip: t(
      'You rarely edit stock by hand: a Purchase adds to it and an order Dispatch takes from it.',
      'Stock હાથથી બદલવાની ભાગ્યે જ જરૂર પડે: Purchase થી વધે છે અને Order Dispatch થી ઘટે છે.',
    ),
    connects: ['/purchase', '/orders', '/products', '/categories'],
  },
  '/raw-materials': {
    title: t('Raw materials', 'Raw materials (કાચો માલ)'),
    purpose: t(
      'Metal and other inputs waiting for production, by weight.',
      'પ્રોડક્શન માટે પડેલી ધાતુ અને બીજો કાચો માલ — વજન પ્રમાણે.',
    ),
    steps: [
      t('Press “Add material”.', '“Add material” દબાવો.'),
      t('Choose the “Material”, enter “Quantity (kg)” and “Low-stock alert at (kg)”, then “Save”.',
        '“Material” પસંદ કરો, “Quantity (kg)” અને “Low-stock alert at (kg)” લખો, પછી “Save”.'),
      t('Use the pencil to correct the weight after material is issued or counted.',
        'માલ વપરાયા કે ગણતરી પછી વજન સુધારવા પેન્સિલ આઇકન વાપરો.'),
    ],
    tip: t(
      'Set the low-stock alert for every material so the “Low stock” card warns you in time.',
      'દરેક માલ માટે low-stock alert મૂકો, જેથી “Low stock” કાર્ડ સમયસર ચેતવે.',
    ),
    connects: ['/purchase', '/products', '/casting', '/forging'],
  },
  '/products': {
    title: t('Products', 'Products (પ્રોડક્ટ)'),
    purpose: t(
      'The list of product names used in Stock, Orders and Purchase.',
      'Stock, Orders અને Purchase માં વપરાતાં પ્રોડક્ટનાં નામની યાદી.',
    ),
    steps: [
      t('Press “Add product”, type the name and press “Save”.',
        '“Add product” દબાવો, નામ લખો અને “Save” દબાવો.'),
      t('The pencil renames a product; the new name shows everywhere.',
        'પેન્સિલ આઇકનથી નામ બદલો; નવું નામ બધે દેખાશે.'),
      t('Search before adding, so the same product is not entered twice.',
        'ઉમેરતા પહેલાં શોધી લો, જેથી એક જ પ્રોડક્ટ બે વાર ન ઉમેરાય.'),
    ],
    tip: t(
      'Agree on one way of naming (for example size after the name) and the lists stay clean.',
      'નામ લખવાની એક જ રીત રાખો (જેમ કે નામ પછી સાઇઝ), તો યાદી ચોખ્ખી રહેશે.',
    ),
    connects: ['/categories', '/stock', '/orders', '/purchase'],
  },
  '/item-master': {
    title: t('Item master', 'Item master (આઇટમ માસ્ટર)'),
    purpose: t(
      'Every item with its sizes, weights, packing and the labour for each finish.',
      'દરેક આઇટમ — તેની સાઇઝ, વજન, પેકિંગ અને દરેક ફિનિશની મજૂરી સાથે.',
    ),
    steps: [
      t('Press “Add item” and fill Item name, Category, Pieces per box and Boxes per carton.',
        '“Add item” દબાવો અને Item name, Category, Pieces per box અને Boxes per carton ભરો.'),
      t('Press “Add size” for each size: inch, mm and “Weight / pc (kg)” — the dozen weight fills in by itself.',
        'દરેક સાઇઝ માટે “Add size” દબાવો: inch, mm અને “Weight / pc (kg)” — ડઝનનું વજન આપોઆપ આવશે.'),
      t('Enter the labour for each finish, then press “Save item”.',
        'દરેક ફિનિશની મજૂરી લખો, પછી “Save item” દબાવો.'),
      t('Click an item to see its sizes; “Edit item” changes it.',
        'આઇટમ પર ક્લિક કરો એટલે તેની સાઇઝ દેખાશે; “Edit item” થી સુધારો.'),
    ],
    tip: t(
      'Client prices and packing invoices are worked out from these weights — enter them carefully once.',
      'ગ્રાહકના ભાવ અને પેકિંગ બિલ આ વજન પરથી ગણાય છે — એક વાર ધ્યાનથી ભરો.',
    ),
    connects: ['/client-management', '/client-portal', '/bills/sales', '/packing'],
  },
  '/categories': {
    title: t('Categories', 'Categories (કેટેગરી)'),
    purpose: t(
      'Groups for your stock items, used in Stock and Purchase.',
      'Stock આઇટમના ગ્રુપ — Stock અને Purchase માં વપરાય છે.',
    ),
    steps: [
      t('Press “Add category”, type the name and press “Save”.',
        '“Add category” દબાવો, નામ લખો અને “Save” દબાવો.'),
      t('The pencil renames a category; the bin deletes it.',
        'પેન્સિલ આઇકનથી નામ બદલો; ડબ્બા આઇકનથી કાઢી નાખો.'),
      t('The list shows how many stock items use each category.',
        'દરેક કેટેગરીમાં કેટલી Stock આઇટમ છે તે લિસ્ટમાં દેખાય છે.'),
    ],
    tip: t(
      'A few clear categories work better than many small ones.',
      'ઘણી નાની કેટેગરી કરતાં થોડી અને સ્પષ્ટ કેટેગરી વધુ સારી.',
    ),
    connects: ['/products', '/stock', '/purchase'],
  },
  '/purchase': {
    title: t('Purchase', 'Purchase (ખરીદી)'),
    purpose: t(
      'Record material bought from suppliers; stock goes up automatically.',
      'સપ્લાયર પાસેથી ખરીદેલો માલ નોંધો; Stock આપોઆપ વધે છે.',
    ),
    steps: [
      t('In the “Suppliers” tab, press “Add supplier” once for each supplier.',
        '“Suppliers” ટેબમાં દરેક સપ્લાયર માટે એક વાર “Add supplier” દબાવો.'),
      t('In “Purchases”, press “New purchase”: choose the supplier, product and category, enter the challan, weight and rate, then “Save”.',
        '“Purchases” માં “New purchase” દબાવો: સપ્લાયર, પ્રોડક્ટ અને કેટેગરી પસંદ કરો, ચલણ, વજન અને ભાવ લખો, પછી “Save”.'),
      t('If the item is already in stock, press “Add to stock” to add to it, or “Skip” to leave stock as it is.',
        'આઇટમ પહેલેથી Stock માં હોય તો તેમાં ઉમેરવા “Add to stock” દબાવો, અથવા Stock ન બદલવો હોય તો “Skip”.'),
      t('The cards on top show “Total bought”, “Paid” and “To pay”.',
        'ઉપરના કાર્ડમાં “Total bought”, “Paid” અને “To pay” દેખાય છે.'),
    ],
    tip: t(
      'Enter the purchase the day the material arrives, so Stock is always right.',
      'માલ આવે તે જ દિવસે ખરીદી નોંધો, જેથી Stock હંમેશાં સાચો રહે.',
    ),
    connects: ['/stock', '/raw-materials', '/rejection'],
  },
  '/rejection': {
    title: t('Rejection', 'Rejection (રિજેક્શન)'),
    purpose: t(
      'Rejected material sent back to a supplier, settled in cash or in goods.',
      'સપ્લાયરને પાછો મોકલેલો રિજેક્ટ માલ — કેશમાં કે માલમાં હિસાબ.',
    ),
    steps: [
      t('Press “New rejection”.', '“New rejection” દબાવો.'),
      t('Choose the supplier and enter the date and “Rejected weight (kg)”.',
        'સપ્લાયર પસંદ કરો અને તારીખ તથા “Rejected weight (kg)” લખો.'),
      t('Under “Settled by”, pick “Cash” and enter the amount — or “Goods from stock” and choose the stock item and quantity.',
        '“Settled by” માં “Cash” પસંદ કરી રકમ લખો — અથવા “Goods from stock” પસંદ કરી Stock આઇટમ અને જથ્થો આપો.'),
      t('Press “Save”; “PDF” downloads the list.',
        '“Save” દબાવો; “PDF” થી યાદી ડાઉનલોડ થશે.'),
    ],
    tip: t(
      'Use the “All / Cash / Goods” tabs to see how rejections were settled.',
      'રિજેક્શનનો હિસાબ કેવી રીતે થયો તે જોવા “All / Cash / Goods” ટેબ વાપરો.',
    ),
    connects: ['/purchase', '/stock'],
  },

  /* ------------------------------- Production ------------------------------- */
  '/subcontracting': {
    title: t('Subcontracting (Job work)', 'Subcontracting (જોબ વર્ક)'),
    purpose: t(
      'Send material to job workers, record what comes back and work out the job pay.',
      'જોબ વર્કરને માલ મોકલો, પાછો આવેલો માલ નોંધો અને જોબની મજૂરી ગણો.',
    ),
    steps: [
      t('Press “Add job work”: choose the contractor and item, enter “Quantity sent”, the material rate and the job work rate, then “Save”.',
        '“Add job work” દબાવો: કોન્ટ્રાક્ટર અને આઇટમ પસંદ કરો, “Quantity sent”, માલનો ભાવ અને જોબ વર્કનો ભાવ લખો, પછી “Save”.'),
      t('When goods come back, press “Return record” on the job card, enter what returned and press “Save return”.',
        'માલ પાછો આવે ત્યારે જોબ કાર્ડ પર “Return record” દબાવો, પાછો આવેલો માલ લખો અને “Save return” દબાવો.'),
      t('Press “Rejection” to set the rejected kg and rate — it is taken off the job pay.',
        'રિજેક્ટ વજન અને ભાવ મૂકવા “Rejection” દબાવો — તે જોબની મજૂરીમાંથી કપાશે.'),
      t('To send a returned lot for plating, press “Send to chrome”.',
        'પાછો આવેલો લોટ પ્લેટિંગમાં મોકલવા “Send to chrome” દબાવો.'),
      t('When everything is back, change the status to “Completed”.',
        'બધો માલ પાછો આવી જાય ત્યારે status “Completed” કરો.'),
    ],
    tip: t(
      'A new lot for the same contractor and item joins the running job, so one job shows the full picture.',
      'એ જ કોન્ટ્રાક્ટર અને આઇટમનો નવો લોટ ચાલુ જોબમાં જ ઉમેરાય છે, તેથી એક જોબમાં આખો હિસાબ દેખાય.',
    ),
    connects: ['/subcontractor', '/crome', '/subcontracting/rejection', '/stock'],
  },
  '/subcontractor': {
    title: t('Subcontractor', 'Subcontractor (કોન્ટ્રાક્ટર)'),
    purpose: t(
      'A statement for each job-work contractor: sent, returned, used and job pay.',
      'દરેક જોબ વર્ક કોન્ટ્રાક્ટરનું સ્ટેટમેન્ટ: મોકલેલો, પાછો આવેલો, વપરાયેલો માલ અને મજૂરી.',
    ),
    steps: [
      t('Set the “Statement period” dates at the top.',
        'ઉપર “Statement period” ની તારીખો મૂકો.'),
      t('Find the contractor and press “View” to open the statement.',
        'કોન્ટ્રાક્ટર શોધો અને સ્ટેટમેન્ટ ખોલવા “View” દબાવો.'),
      t('Press “PDF” (or “Statement PDF” inside) to download it for the contractor.',
        'કોન્ટ્રાક્ટરને આપવા “PDF” (અથવા અંદર “Statement PDF”) દબાવી ડાઉનલોડ કરો.'),
    ],
    tip: t(
      'The “Still out” column shows the material a contractor has not yet returned.',
      '“Still out” કૉલમ બતાવે છે કે કોન્ટ્રાક્ટર પાસે હજી કેટલો માલ બાકી છે.',
    ),
    connects: ['/subcontracting', '/subcontracting/rejection'],
  },
  '/crome': {
    title: t('Crome', 'Crome (ક્રોમ પ્લેટિંગ)'),
    purpose: t(
      'Lots sent from job work to chrome plating, and what came back.',
      'જોબ વર્કમાંથી ક્રોમ પ્લેટિંગમાં મોકલેલા લોટ, અને તેમાંથી પાછો આવેલો માલ.',
    ),
    steps: [
      t('Lots arrive here when you press “Send to chrome” in Subcontracting (Job work).',
        'Subcontracting (Job work) માં “Send to chrome” દબાવો એટલે લોટ અહીં આવે છે.'),
      t('When plated goods return, press “Return record”, enter the return date and gross weight, then “Save return”.',
        'પ્લેટિંગ થયેલો માલ પાછો આવે ત્યારે “Return record” દબાવો, તારીખ અને gross વજન લખો, પછી “Save return”.'),
      t('“Note the stock item this goes into” keeps a stock note on the lot. It does not change the Stock page — add the item there.',
        '“Note the stock item this goes into” થી લોટ પર Stock ની નોંધ રહે છે. તેનાથી Stock પેજ બદલાતું નથી — આઇટમ ત્યાં જઈને ઉમેરો.'),
      t('For a party-wise PDF, press “Crome report”, choose the party and dates, then “Download PDF”.',
        'પાર્ટી પ્રમાણે PDF માટે “Crome report” દબાવો, પાર્ટી અને તારીખ પસંદ કરો, પછી “Download PDF”.'),
    ],
    tip: t(
      'The “In progress” card shows how many kg are lying at the plating party right now.',
      '“In progress” કાર્ડ બતાવે છે કે અત્યારે પ્લેટિંગ પાર્ટી પાસે કેટલા kg માલ પડ્યો છે.',
    ),
    connects: ['/subcontracting', '/stock'],
  },
  '/subcontracting/rejection': {
    title: t('Job work rejection', 'Job work rejection (જોબ વર્ક રિજેક્શન)'),
    purpose: t(
      'Rejected material per job work, charged to the job worker and taken off their job pay.',
      'દરેક જોબ વર્કનો રિજેક્ટ માલ — જોબ વર્કરના ખાતે અને તેની મજૂરીમાંથી કપાત.',
    ),
    steps: [
      t('Search by contractor, item or job number, and set the From and To dates.',
        'કોન્ટ્રાક્ટર, આઇટમ કે જોબ નંબરથી શોધો, અને From તથા To તારીખ મૂકો.'),
      t('Read the cards: “Total rejection” and “Deducted from job pay”.',
        'કાર્ડ વાંચો: “Total rejection” અને “Deducted from job pay”.'),
      t('Use the pencil (“Edit rejection”) to correct the kg or the rate of a job.',
        'કોઈ જોબનું વજન કે ભાવ સુધારવા પેન્સિલ (“Edit rejection”) વાપરો.'),
    ],
    tip: t(
      'Rejection is first entered on the job card in Subcontracting; this screen is where you review it all together.',
      'રિજેક્શન પહેલાં Subcontracting ના જોબ કાર્ડ પર નોંધાય છે; અહીં બધું એકસાથે તપાસી શકાય.',
    ),
    connects: ['/subcontracting', '/subcontractor'],
  },
  '/casting': {
    title: t('Casting', 'Casting (કાસ્ટિંગ)'),
    purpose: t(
      'Mell (melt) received, and the by-products sold: brass, kadi and lokhand (iron).',
      'આવેલું મેલ, અને વેચેલી બાય-પ્રોડક્ટ: પિત્તળ, કડી અને લોખંડ.',
    ),
    steps: [
      t('In the “Mell in” tab, press “Add mell”, enter the date and weight, then “Save”.',
        '“Mell in” ટેબમાં “Add mell” દબાવો, તારીખ અને વજન લખો, પછી “Save”.'),
      t('In the “Sales” tab, press “Add sale” and enter the brass, kadi and lokhand weights with the rate per kg.',
        '“Sales” ટેબમાં “Add sale” દબાવો અને પિત્તળ, કડી અને લોખંડનું વજન kg ના ભાવ સાથે લખો.'),
      t('Set the dates to see one period; “Clear” removes the filter.',
        'કોઈ એક સમયગાળો જોવા તારીખો મૂકો; “Clear” થી ફિલ્ટર નીકળી જશે.'),
      t('Press “PDF” to download the register.',
        'રજિસ્ટર ડાઉનલોડ કરવા “PDF” દબાવો.'),
    ],
    tip: t(
      'The cards on top add up total mell and each by-product, so the yield is easy to compare.',
      'ઉપરના કાર્ડમાં કુલ મેલ અને દરેક બાય-પ્રોડક્ટનો સરવાળો આવે છે, તેથી ઉતારો સરખાવવો સહેલો.',
    ),
    connects: ['/raw-materials', '/scrap', '/forging'],
  },
  '/forging': {
    title: t('Forging', 'Forging (ફોર્જિંગ)'),
    purpose: t(
      'Wire sent to forging parties, what came back, and the balance lying with each party.',
      'ફોર્જિંગ પાર્ટીને મોકલેલો વાયર, પાછો આવેલો માલ, અને દરેક પાર્ટી પાસે પડેલું બાકી.',
    ),
    steps: [
      t('Press “Wire out”, choose the party, enter the challan and weight, then “Save”.',
        '“Wire out” દબાવો, પાર્ટી પસંદ કરો, ચલણ અને વજન લખો, પછી “Save”.'),
      t('When material returns, press “Goods in”, choose “What came back” (chhol, taiyar maal or rejection) and enter the weight.',
        'માલ પાછો આવે ત્યારે “Goods in” દબાવો, “What came back” (છોલ, તૈયાર માલ કે રિજેક્શન) પસંદ કરો અને વજન લખો.'),
      t('The “By party” tab shows each party’s balance: wire − (chhol + taiyar maal + rejection).',
        '“By party” ટેબમાં દરેક પાર્ટીનું બાકી દેખાય: વાયર − (છોલ + તૈયાર માલ + રિજેક્શન).'),
      t('The “Register” tab lists every entry; “Report” downloads the PDF.',
        '“Register” ટેબમાં દરેક એન્ટ્રી દેખાય; “Report” થી PDF ડાઉનલોડ થશે.'),
    ],
    tip: t(
      'Check “Balance with parties” on top — that is your wire still lying outside.',
      'ઉપર “Balance with parties” તપાસો — એટલો તમારો વાયર હજી બહાર પડ્યો છે.',
    ),
    connects: ['/raw-materials', '/casting', '/scrap'],
  },
  '/scrap': {
    title: t('Scrap', 'Scrap (ભંગાર)'),
    purpose: t(
      'Scrap sent out, by weight; Book B also tracks the rate, amount and money pending.',
      'બહાર મોકલેલો ભંગાર — વજન પ્રમાણે; Book B માં ભાવ, રકમ અને બાકી પૈસા પણ.',
    ),
    steps: [
      t('Choose “Book A” (weight only) or “Book B” (weight and money).',
        '“Book A” (ફક્ત વજન) કે “Book B” (વજન અને પૈસા) પસંદ કરો.'),
      t('Press “Add scrap”: choose the contractor, enter the challan, item and weights, then “Save”.',
        '“Add scrap” દબાવો: કોન્ટ્રાક્ટર પસંદ કરો, ચલણ, આઇટમ અને વજન લખો, પછી “Save”.'),
      t('In Book B, press “Withdraw” on an entry to record money taken against it.',
        'Book B માં એન્ટ્રી સામે લીધેલા પૈસા નોંધવા “Withdraw” દબાવો.'),
      t('Press “PDF” to download the book you are looking at.',
        'જે Book ખુલ્લી છે તે ડાઉનલોડ કરવા “PDF” દબાવો.'),
    ],
    tip: t(
      'In Book B the “Pending” card is the money still to come for scrap.',
      'Book B માં “Pending” કાર્ડ એટલે ભંગારના હજી આવવાના બાકી પૈસા.',
    ),
    connects: ['/casting', '/forging', '/cashflow'],
  },
  '/gres': {
    title: t('Gres', 'Gres (ગ્રીસ ફિલિંગ)'),
    purpose: t(
      'Gres filling: items sent to a vendor on a chitthi and returned by weight.',
      'ગ્રીસ ફિલિંગ: ચિઠ્ઠીથી વેન્ડરને મોકલેલી આઇટમ અને વજન પ્રમાણે પાછી આવેલી.',
    ),
    steps: [
      t('Press “New gres” and enter the Vendor, “Chitthi no.” and Date.',
        '“New gres” દબાવો અને Vendor, “Chitthi no.” અને તારીખ લખો.'),
      t('Press “Add item” for each line: Item, Size, Net kg and ₹/kg; then “Save”.',
        'દરેક લાઇન માટે “Add item” દબાવો: Item, Size, Net kg અને ₹/kg; પછી “Save”.'),
      t('When goods come back, press “Return”, enter the date and “Weight received (kg)”, then “Save”.',
        'માલ પાછો આવે ત્યારે “Return” દબાવો, તારીખ અને “Weight received (kg)” લખો, પછી “Save”.'),
      t('Use the “Pending / Complete / All” tabs to see what is still out.',
        'હજી શું બહાર છે તે જોવા “Pending / Complete / All” ટેબ વાપરો.'),
    ],
    tip: t(
      'The “Weight still out” card is the total kg lying with gres vendors.',
      '“Weight still out” કાર્ડ એટલે ગ્રીસ વેન્ડરો પાસે પડેલું કુલ વજન.',
    ),
    connects: ['/item-master', '/outside-gres'],
  },
  '/in-house-plating': {
    title: t('In-house plating', 'In-house plating (પોતાનું પ્લેટિંગ)'),
    purpose: t(
      'Party-wise totals for in-side job work in your own plating shop: sent, back, still out and value.',
      'પોતાની પ્લેટિંગ શોપના in-side જોબ વર્કનો પાર્ટી પ્રમાણે હિસાબ: મોકલેલો, પાછો આવેલો, બાકી અને કિંમત.',
    ),
    steps: [
      t('Read the cards on top: “Sent”, “Back”, “Still out” and “Value”.',
        'ઉપરના કાર્ડ વાંચો: “Sent”, “Back”, “Still out” અને “Value”.'),
      t('The table shows each party’s chitthis, kg sent, kg still out and “Avg days out”.',
        'ટેબલમાં દરેક પાર્ટીની ચિઠ્ઠી, મોકલેલા kg, બાકી kg અને “Avg days out” દેખાય છે.'),
      t('Click a party to see every chitthi, marked “Done” or “Open”.',
        'પાર્ટી પર ક્લિક કરો એટલે દરેક ચિઠ્ઠી “Done” કે “Open” સાથે દેખાશે.'),
    ],
    tip: t(
      'Nothing is entered here: the figures come from the in-side jobs in Subcontracting (Job work).',
      'અહીં કંઈ ભરવાનું નથી: આંકડા Subcontracting (Job work) ના in-side જોબ પરથી આવે છે.',
    ),
    connects: ['/subcontracting', '/outside-job-work', '/crome'],
  },
  '/outside-job-work': {
    title: t('Outside job work', 'Outside job work (બહારનું જોબ વર્ક)'),
    purpose: t(
      'Vendor-wise totals for job work sent outside: sent, back, still out and value.',
      'બહાર મોકલેલા જોબ વર્કનો વેન્ડર પ્રમાણે હિસાબ: મોકલેલો, પાછો આવેલો, બાકી અને કિંમત.',
    ),
    steps: [
      t('Read the cards on top: “Sent”, “Back”, “Still out” and “Value”.',
        'ઉપરના કાર્ડ વાંચો: “Sent”, “Back”, “Still out” અને “Value”.'),
      t('The table shows each vendor’s chitthis, kg sent, kg still out and “Avg days out”.',
        'ટેબલમાં દરેક વેન્ડરની ચિઠ્ઠી, મોકલેલા kg, બાકી kg અને “Avg days out” દેખાય છે.'),
      t('Click a vendor to see every chitthi, marked “Done” or “Open”.',
        'વેન્ડર પર ક્લિક કરો એટલે દરેક ચિઠ્ઠી “Done” કે “Open” સાથે દેખાશે.'),
    ],
    tip: t(
      'A red “Avg days out” means material has been lying with that vendor for a long time — follow up.',
      '“Avg days out” લાલ હોય તો માલ તે વેન્ડર પાસે લાંબા સમયથી પડ્યો છે — ફોલો-અપ કરો.',
    ),
    connects: ['/subcontracting', '/in-house-plating', '/subcontractor'],
  },
  '/outside-gres': {
    title: t('Outside gres', 'Outside gres (બહારનું ગ્રીસ)'),
    purpose: t(
      'Vendor-wise totals for gres filling: sent, back, still out and value.',
      'ગ્રીસ ફિલિંગનો વેન્ડર પ્રમાણે હિસાબ: મોકલેલો, પાછો આવેલો, બાકી અને કિંમત.',
    ),
    steps: [
      t('Read the cards on top: “Sent”, “Back”, “Still out” and “Value”.',
        'ઉપરના કાર્ડ વાંચો: “Sent”, “Back”, “Still out” અને “Value”.'),
      t('The table shows each vendor’s chitthis, kg sent, kg still out and “Avg days out”.',
        'ટેબલમાં દરેક વેન્ડરની ચિઠ્ઠી, મોકલેલા kg, બાકી kg અને “Avg days out” દેખાય છે.'),
      t('Click a vendor to see every gres chitthi, marked “Done” or “Open”.',
        'વેન્ડર પર ક્લિક કરો એટલે દરેક ગ્રીસ ચિઠ્ઠી “Done” કે “Open” સાથે દેખાશે.'),
    ],
    tip: t(
      'Nothing is entered here: the figures come from the chitthis on the Gres screen.',
      'અહીં કંઈ ભરવાનું નથી: આંકડા Gres સ્ક્રીનની ચિઠ્ઠીઓ પરથી આવે છે.',
    ),
    connects: ['/gres', '/item-master'],
  },
  '/packing': {
    title: t('Packing invoices', 'Packing invoices (પેકિંગ બિલ)'),
    purpose: t(
      'Carton-wise packing with the billing rate and the weight loss.',
      'કાર્ટન પ્રમાણે પેકિંગ — બિલિંગ ભાવ અને વજનની ઘટ સાથે.',
    ),
    steps: [
      t('Press “New invoice” and enter the “Invoice no.”, Date and Party.',
        '“New invoice” દબાવો અને “Invoice no.”, તારીખ અને Party લખો.'),
      t('Press “Add line” for each carton: Item, Size, Finish, Carton no., Boxes, Pcs / box, Box weight and Scrap ₹/kg.',
        'દરેક કાર્ટન માટે “Add line” દબાવો: Item, Size, Finish, Carton no., Boxes, Pcs / box, Box weight અને Scrap ₹/kg.'),
      t('Press “Save”.', '“Save” દબાવો.'),
      t('Press the printer icon on an invoice to see the preview, then “Print”.',
        'બિલ પરના પ્રિન્ટર આઇકનથી પ્રિવ્યૂ જુઓ, પછી “Print”.'),
    ],
    tip: t(
      'The rate per piece and the loss are worked out from the dozen weight in Item master — you do not type them.',
      'નંગનો ભાવ અને ઘટ Item master ના ડઝન વજન પરથી આપોઆપ ગણાય છે — લખવાની જરૂર નથી.',
    ),
    connects: ['/item-master', '/export-invoices', '/client-management'],
  },

  /* -------------------------------- Customers ------------------------------- */
  '/client-management': {
    title: t('Client management', 'Client management (ગ્રાહકના ભાવ)'),
    purpose: t(
      'Each client’s item list and prices; finish prices follow the S.S. price through formulas.',
      'દરેક ગ્રાહકની આઇટમ યાદી અને ભાવ; ફિનિશના ભાવ S.S. ભાવ પરથી ફોર્મ્યુલાથી ગણાય છે.',
    ),
    steps: [
      t('Pick a client from the list on the left.',
        'ડાબી બાજુની યાદીમાંથી ગ્રાહક પસંદ કરો.'),
      t('Press “Add items” and tick the item sizes this client buys.',
        '“Add items” દબાવો અને આ ગ્રાહક જે સાઇઝ લે છે તેના પર ટિક કરો.'),
      t('Type the S.S. price in the table — it saves when you leave the box, and the other finish prices follow.',
        'ટેબલમાં S.S. ભાવ લખો — ખાનામાંથી બહાર નીકળતાં જ સેવ થશે, અને બીજી ફિનિશના ભાવ આપોઆપ બદલાશે.'),
      t('“Global formulas” sets the rule for everyone; “Client formulas” changes it for one client. Finish with “Save formulas”.',
        '“Global formulas” બધા માટે નિયમ મૂકે છે; “Client formulas” એક ગ્રાહક માટે બદલે છે. છેલ્લે “Save formulas”.'),
    ],
    tip: t(
      'Use the highlighter icon to mark the rows you want to discuss with the client.',
      'ગ્રાહક સાથે જે લાઇનની વાત કરવી હોય તેને હાઇલાઇટર આઇકનથી માર્ક કરો.',
    ),
    connects: ['/item-master', '/client-portal', '/bills/sales'],
  },
  '/client-portal': {
    title: t('Client portal', 'Client portal (ગ્રાહક પોર્ટલ)'),
    purpose: t(
      'Order requests from your customers and the catalogue they choose from; you approve them here.',
      'ગ્રાહકોની Order રિક્વેસ્ટ અને તેઓ જેમાંથી પસંદ કરે છે તે કેટલોગ; તમે અહીં મંજૂર કરો.',
    ),
    steps: [
      t('In the “Clients” tab, press “Add client” and fill Company, Contact person, Phone, City and Login ID; then “Save”.',
        '“Clients” ટેબમાં “Add client” દબાવો અને Company, Contact person, Phone, City અને Login ID ભરો; પછી “Save”.'),
      t('In “Order requests”, open a request and press “Approve” or “Reject”; you can add a short reply.',
        '“Order requests” માં રિક્વેસ્ટ ખોલો અને “Approve” કે “Reject” દબાવો; ટૂંકો જવાબ પણ લખી શકાય.'),
      t('After the goods leave, press “Mark dispatched”.',
        'માલ રવાના થાય પછી “Mark dispatched” દબાવો.'),
      t('The “Client app” tab previews the customer’s screen: pick a client, add items and press “Send order request” to see how a request arrives.',
        '“Client app” ટેબ ગ્રાહકની સ્ક્રીનનો પ્રિવ્યૂ બતાવે છે: ગ્રાહક પસંદ કરો, આઇટમ ઉમેરો અને “Send order request” દબાવીને જુઓ કે રિક્વેસ્ટ કેવી રીતે આવે છે.'),
    ],
    tip: t(
      'The catalogue comes from Item master — add an item there and it shows here.',
      'કેટલોગ Item master પરથી આવે છે — ત્યાં આઇટમ ઉમેરો એટલે અહીં દેખાશે.',
    ),
    connects: ['/item-master', '/client-management', '/orders'],
  },

  /* --------------------------------- People --------------------------------- */
  '/hr/employees': {
    title: t('Employees', 'Employees (કર્મચારી)'),
    purpose: t(
      'The staff list with department, shift and salary — the base for attendance and payroll.',
      'કર્મચારીઓની યાદી — વિભાગ, શિફ્ટ અને પગાર સાથે; હાજરી અને Payroll નો આધાર.',
    ),
    steps: [
      t('Press “Add employee”.', '“Add employee” દબાવો.'),
      t('Fill Full name, Employee code, Mobile, Department, Designation, Type, Shift, Joining date and Monthly salary; then “Save”.',
        'Full name, Employee code, Mobile, Department, Designation, Type, Shift, Joining date અને Monthly salary ભરો; પછી “Save”.'),
      t('Press the face icon (“Enrol face”) on the row and then “Capture face”, so the Face kiosk can recognise the person.',
        'લાઇન પર ચહેરાનું આઇકન (“Enrol face”) દબાવો અને પછી “Capture face”, જેથી Face kiosk તે વ્યક્તિને ઓળખી શકે.'),
      t('Use the “Active / Left / All” tabs to see who is working now; the pencil edits a person.',
        'અત્યારે કોણ કામ કરે છે તે જોવા “Active / Left / All” ટેબ વાપરો; વિગત બદલવા પેન્સિલ આઇકન.'),
    ],
    tip: t(
      'The shift decides who is counted late, and the monthly salary is what Payroll starts from.',
      'શિફ્ટ પરથી મોડું ગણાય છે, અને Payroll ની ગણતરી માસિક પગારથી શરૂ થાય છે.',
    ),
    connects: ['/hr/kiosk', '/hr/attendance', '/hr/leave', '/hr/payroll'],
  },
  '/hr/attendance': {
    title: t('Attendance', 'Attendance (હાજરી)'),
    purpose: t(
      'Daily and monthly attendance, filled from the punches taken at the face kiosk.',
      'રોજની અને મહિનાની હાજરી — Face kiosk પર થયેલા પંચ પરથી ભરાય છે.',
    ),
    steps: [
      t('In “Daily”, pick the date to see each person’s In, Out, Status and Source.',
        '“Daily” માં તારીખ પસંદ કરો — દરેકનો In, Out, Status અને Source દેખાશે.'),
      t('The cards on top count Present, Late, On leave and Absent / not punched.',
        'ઉપરના કાર્ડમાં Present, Late, On leave અને Absent / not punched ની ગણતરી આવે છે.'),
      t('Switch to “Monthly register” and choose the month to see the whole month at once.',
        'આખો મહિનો એકસાથે જોવા “Monthly register” પર જાઓ અને મહિનો પસંદ કરો.'),
      t('Press “Open kiosk” to take punches.',
        'પંચ લેવા “Open kiosk” દબાવો.'),
    ],
    tip: t(
      'Payroll is calculated from this register, so check it before the month closes.',
      'Payroll આ રજિસ્ટર પરથી ગણાય છે, તેથી મહિનો પૂરો થાય તે પહેલાં તપાસી લો.',
    ),
    connects: ['/hr/kiosk', '/hr/employees', '/hr/leave', '/hr/payroll'],
  },
  '/hr/units': {
    title: t('Units & locations', 'Units & locations (યુનિટ અને લોકેશન)'),
    purpose: t(
      'The sites where attendance is taken, each with an optional location check, and the separate attendance app for the gate.',
      'જ્યાં હાજરી લેવાય છે તે યુનિટ — દરેકમાં લોકેશન ચેક વૈકલ્પિક છે — અને ગેટ માટેની અલગ હાજરી એપ.',
    ),
    steps: [
      t('Press “Add unit” and give it a name. That alone is enough: the location is optional.',
        '“Add unit” દબાવો અને નામ આપો. આટલું પૂરતું છે: લોકેશન વૈકલ્પિક છે.'),
      t('For a location check, stand at the gate and press “Use this device’s location”, then set the radius in metres.',
        'લોકેશન ચેક માટે ગેટ પર ઊભા રહી “Use this device’s location” દબાવો, પછી મીટરમાં radius નક્કી કરો.'),
      t('Choose the check: off, note where each punch is taken, or allow punches only at the unit.',
        'ચેક પસંદ કરો: બંધ, દરેક પંચ ક્યાં થયો તે નોંધો, અથવા ફક્ત યુનિટ પર જ પંચ થવા દો.'),
      t('In Employees, pick each person’s unit. Someone without a unit can punch at any of them.',
        'Employees માં દરેકનું યુનિટ પસંદ કરો. યુનિટ વગરની વ્યક્તિ ગમે તે યુનિટ પર પંચ કરી શકે છે.'),
      t('For the gate device, add a login with the role “Attendance” in Users and sign in once in the attendance app.',
        'ગેટના ડિવાઇસ માટે Users માં “Attendance” રોલવાળું લોગિન બનાવો અને હાજરી એપમાં એક વાર સાઇન ઇન કરો.'),
    ],
    tip: t(
      'Inside a building GPS can be off by 30–50 metres, so keep the radius at 100 metres or more.',
      'બિલ્ડિંગની અંદર GPS 30–50 મીટર ખોટું બતાવી શકે છે, તેથી radius 100 મીટર કે વધુ રાખો.',
    ),
    connects: ['/hr/kiosk', '/hr/employees', '/hr/attendance', '/users'],
  },
  '/hr/kiosk': {
    title: t('Face kiosk', 'Face kiosk (ફેસ હાજરી)'),
    purpose: t(
      'A punch-in / punch-out terminal for the gate: the camera recognises the employee and the punch goes straight to Attendance.',
      'ગેટ પર મૂકવાનું પંચ-ઇન / પંચ-આઉટ ટર્મિનલ: કેમેરા કર્મચારીને ઓળખે છે અને પંચ સીધો Attendance માં જાય છે.',
    ),
    steps: [
      t('First enrol each person once: in Employees, press the face icon (“Enrol face”) on their row and then “Capture face”.',
        'પહેલાં દરેકનો ચહેરો એક વાર નોંધો: Employees માં તેમની લાઇન પર ચહેરાનું આઇકન (“Enrol face”) દબાવો અને પછી “Capture face”.'),
      t('Open this screen on the tablet or laptop at the gate and allow the camera. The first time, face recognition takes a few seconds to load.',
        'ગેટ પરના ટેબ્લેટ કે લેપટોપ પર આ સ્ક્રીન ખોલો અને કેમેરાની મંજૂરી આપો. પહેલી વાર ફેસ રેકગ્નિશન લોડ થતાં થોડી સેકન્ડ લાગે છે.'),
      t('The person looks at the camera and presses “Scan face” — or tick “Auto-scan” so nobody has to touch the screen.',
        'કર્મચારી કેમેરા સામે જુએ અને “Scan face” દબાવે — અથવા “Auto-scan” પર ટિક કરો, જેથી સ્ક્રીનને અડવું ન પડે.'),
      t('The screen shows the name and time. The first punch of the day is IN, the next is OUT.',
        'સ્ક્રીન પર નામ અને સમય દેખાશે. દિવસનો પહેલો પંચ IN અને પછીનો OUT ગણાય છે.'),
      t('If the camera does not recognise someone, pick them under “Manual punch” and press “Punch manually” — it is saved as a manual punch.',
        'કેમેરા કોઈને ન ઓળખે તો “Manual punch” માં તેમનું નામ પસંદ કરી “Punch manually” દબાવો — તે મેન્યુઅલ પંચ તરીકે સેવ થશે.'),
    ],
    tip: t(
      'Good light on the face and one person at a time give the quickest, surest match.',
      'ચહેરા પર સારો પ્રકાશ અને એક સમયે એક જ વ્યક્તિ — આટલું હોય તો ઓળખ સૌથી ઝડપી અને પાકી થાય.',
    ),
    connects: ['/hr/employees', '/hr/attendance', '/hr/payroll'],
  },
  '/hr/leave': {
    title: t('Leave', 'Leave (રજા)'),
    purpose: t(
      'Leave requests and their approval.',
      'રજાની અરજી અને તેની મંજૂરી.',
    ),
    steps: [
      t('Press “New request”, choose the Employee and Leave type, set From and To, write the reason, then “Submit”.',
        '“New request” દબાવો, Employee અને Leave type પસંદ કરો, From અને To તારીખ મૂકો, કારણ લખો, પછી “Submit”.'),
      t('In the “Pending” tab, press “Approve” — or the cross to reject.',
        '“Pending” ટેબમાં “Approve” દબાવો — અથવા નામંજૂર કરવા ચોકડી (✕).'),
      t('The “Approved”, “Rejected” and “All” tabs keep the history.',
        '“Approved”, “Rejected” અને “All” ટેબમાં જૂનો રેકોર્ડ રહે છે.'),
    ],
    tip: t(
      'The “Upcoming days off” card helps you plan the shift before people are away.',
      '“Upcoming days off” કાર્ડથી લોકો રજા પર જાય તે પહેલાં શિફ્ટનું આયોજન થઈ શકે.',
    ),
    connects: ['/hr/employees', '/hr/attendance', '/hr/payroll'],
  },
  '/hr/payroll': {
    title: t('Payroll', 'Payroll (પગાર)'),
    purpose: t(
      'The month’s salary worked out from attendance, with PF, ESIC and PT deductions.',
      'હાજરી પરથી ગણાયેલો મહિનાનો પગાર — PF, ESIC અને PT ની કપાત સાથે.',
    ),
    steps: [
      t('Choose the month at the top right.',
        'ઉપર જમણી બાજુ મહિનો પસંદ કરો.'),
      t('Check each person’s Present, Half, Absent, Payable days, Gross, Deductions and Net pay.',
        'દરેકના Present, Half, Absent, Payable days, Gross, Deductions અને Net pay તપાસો.'),
      t('Click a person to open the “Salary slip”, then press “Print”.',
        'કોઈના નામ પર ક્લિક કરો એટલે “Salary slip” ખૂલશે, પછી “Print” દબાવો.'),
    ],
    tip: t(
      'Nothing is typed here. If a figure looks wrong, correct the attendance or the salary in Employees and it recalculates.',
      'અહીં કંઈ લખવાનું નથી. આંકડો ખોટો લાગે તો હાજરી કે Employees માં પગાર સુધારો — ગણતરી આપોઆપ બદલાશે.',
    ),
    connects: ['/hr/attendance', '/hr/employees', '/hr/leave'],
  },

  /* -------------------------------- Accounts -------------------------------- */
  '/cashflow': {
    title: t('Cashflow', 'Cashflow (રોજમેળ)'),
    purpose: t(
      'The daily cash book: money in, money out, and closing the day.',
      'રોજનો રોજમેળ: આવેલા પૈસા, ગયેલા પૈસા અને દિવસ બંધ કરવો.',
    ),
    steps: [
      t('Pick the date with the arrows or the calendar; “Today” brings you back.',
        'તીર કે કેલેન્ડરથી તારીખ પસંદ કરો; “Today” થી આજ પર પાછા આવો.'),
      t('Under “Money in”, press “Add”, enter the amount, party, payment type and a note, then “Save”.',
        '“Money in” નીચે “Add” દબાવો, રકમ, પાર્ટી, payment type અને નોંધ લખો, પછી “Save”.'),
      t('Do the same under “Money out” for expenses and payments.',
        'ખર્ચ અને ચુકવણી માટે “Money out” નીચે એ જ રીતે કરો.'),
      t('At the end of the day press “Close day”: the balance is carried to the next day and the day is locked.',
        'દિવસના અંતે “Close day” દબાવો: બાકી આગળના દિવસમાં જશે અને તે દિવસ લૉક થશે.'),
    ],
    tip: t(
      'Watch “Days not closed” — close old days first so the carried balance stays right.',
      '“Days not closed” પર નજર રાખો — પહેલાં જૂના દિવસ બંધ કરો, જેથી આગળ લઈ જવાતું બાકી સાચું રહે.',
    ),
    connects: ['/payments', '/parties', '/scrap'],
  },

  /* --------------------------------- System --------------------------------- */
  '/settings': {
    title: t('Settings', 'Settings (સેટિંગ)'),
    purpose: t(
      'Your company name, logo, colour and theme — and the controls for the sample data.',
      'તમારી કંપનીનું નામ, લોગો, રંગ અને થીમ — અને સેમ્પલ ડેટાના કંટ્રોલ.',
    ),
    steps: [
      t('Type your “Company name” and “Tagline”, and press “Upload” to add your logo (under 300 KB).',
        'તમારું “Company name” અને “Tagline” લખો, અને લોગો મૂકવા “Upload” દબાવો (300 KB થી નાનો).'),
      t('Pick a “Brand colour” and the “Light” or “Dark” theme.',
        '“Brand colour” અને “Light” કે “Dark” થીમ પસંદ કરો.'),
      t('“Restore sample data” brings the sample records back in the marked modules and removes what was entered in them since. Only an admin or owner can do it, and it asks you to confirm first.',
        '“Restore sample data” થી માર્ક કરેલા મોડ્યુલમાં સેમ્પલ રેકોર્ડ પાછા આવે છે અને ત્યાર પછી તેમાં ભરેલું બધું નીકળી જાય છે. આ ફક્ત admin કે owner કરી શકે, અને પહેલાં કન્ફર્મ કરવાનું પૂછશે.'),
      t('“Start with blank data” empties the marked modules — the sample records and anything entered in them — for every user, so you can enter your own. It also asks first.',
        '“Start with blank data” માર્ક કરેલા મોડ્યુલ બધા યુઝર માટે ખાલી કરે છે — સેમ્પલ રેકોર્ડ અને તેમાં ભરેલું બધું — જેથી તમે પોતાનો ડેટા ભરી શકો. તે પણ પહેલાં પૂછશે.'),
    ],
    tip: t(
      'The name, logo and colour are remembered on this device; set them again on another computer.',
      'નામ, લોગો અને રંગ આ ડિવાઇસ પર યાદ રહે છે; બીજા કમ્પ્યુટર પર ફરી સેટ કરવા પડશે.',
    ),
    connects: ['/dashboard'],
  },
  // The Users page (src/app/pages/Users.tsx). Used once it is routed at /users and listed in nav.ts.
  '/users': {
    title: t('Users', 'Users (યુઝર)'),
    purpose: t(
      'Your team’s logins: who can sign in to this workspace. Only an Admin or Owner can change them.',
      'તમારી ટીમના લોગિન: આ વર્કસ્પેસમાં કોણ સાઇન ઇન કરી શકે. ફક્ત Admin કે Owner તેમાં ફેરફાર કરી શકે.',
    ),
    steps: [
      t('Press “Add user”, type the person’s Email and a Password, choose the Role (“Admin” or “Owner”), then press “Add user”.',
        '“Add user” દબાવો, વ્યક્તિનું Email અને Password લખો, Role (“Admin” કે “Owner”) પસંદ કરો, પછી “Add user” દબાવો.'),
      t('Give the email and password to the person yourself — the password is not shown again after you save.',
        'Email અને Password તે વ્યક્તિને તમે જાતે આપો — સેવ કર્યા પછી Password ફરી દેખાતો નથી.'),
      t('The key icon sets a new password; the pencil changes the role.',
        'ચાવીના આઇકનથી નવો Password મૂકો; પેન્સિલ આઇકનથી Role બદલો.'),
      t('The power icon turns a login off for a while, and on again; the bin deletes it for good.',
        'પાવર આઇકનથી લોગિન થોડા સમય માટે બંધ થાય, અને ફરી ચાલુ થાય; ડબ્બા આઇકનથી કાયમ માટે ડિલીટ થાય.'),
    ],
    tip: t(
      'Give each person their own login instead of sharing one: everyone still sees the same data, and one login can be stopped without disturbing the rest.',
      'એક જ લોગિન બધા વચ્ચે વહેંચવાને બદલે દરેકને પોતાનું લોગિન આપો: બધાને એક જ ડેટા દેખાશે, અને જરૂર પડે ત્યારે એક લોગિન બીજાને અડચણ વગર બંધ કરી શકાશે.',
    ),
    connects: ['/settings', '/dashboard'],
  },
};

/** The entry for the open page: longest matching route wins. */
export function helpFor(pathname: string): { path: string; entry: HelpEntry } | null {
  const path = Object.keys(HELP)
    .filter(p => pathname === p || pathname.startsWith(`${p}/`))
    .sort((a, b) => b.length - a.length)[0];
  return path ? { path, entry: HELP[path] } : null;
}

const LANG_KEY = 'help:lang';

export function loadLang(): Lang {
  try { return localStorage.getItem(LANG_KEY) === 'gu' ? 'gu' : 'en'; } catch { return 'en'; }
}

export function saveLang(lang: Lang) {
  try { localStorage.setItem(LANG_KEY, lang); } catch { /* storage blocked */ }
}
