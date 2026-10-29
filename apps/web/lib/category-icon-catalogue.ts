/**
 * Curated catalogue of lucide icons for category avatars — metadata only (names, labels, keywords,
 * groups). No icon components are imported here, so this module stays small; the components for
 * these names live in `category-icon-components.ts`, which is only loaded on demand.
 *
 * Line format inside each group: `Name[=Label] | search keywords`
 * Name is the lucide-react export name; the stored key is `Icon<Name>`.
 * The label defaults to the name split into words ("ShoppingCart" → "Shopping cart").
 */

export interface IconEntry {
  /** Stored key, e.g. "IconShoppingCart". */
  key: string;
  /** lucide-react export name, e.g. "ShoppingCart". */
  name: string;
  label: string;
  keywords: string[];
  group: string;
}

const RAW: Record<string, string> = {
  "Food": `
    Utensils=Dining | food eat restaurant meal dinner lunch cutlery
    UtensilsCrossed=Restaurant | food dining eat out meal takeaway cutlery kitchen
    ChefHat=Cooking | chef kitchen cook recipe meal kit
    CookingPot=Home cooking | pot stew kitchen meal prep
    HandPlatter=Catering | waiter service platter takeaway delivery
    ConciergeBell=Room service | hotel bell service tip
    Hamburger=Burger | fast food takeaway junk
    Pizza | takeaway fast food italian slice
    Sandwich | lunch deli snack bread
    Soup | bowl ramen noodles lunch warm
    Salad | healthy greens lunch vegan
    Beef=Meat | butcher steak beef protein
    Drumstick=Chicken | meat poultry wings bbq
    Ham | pork meat deli
    Fish | seafood sushi fishmonger
    Shrimp=Seafood | prawn shellfish
    EggFried=Breakfast | egg brunch fried
    Egg | eggs groceries farm
    Croissant=Bakery | pastry bread breakfast
    Wheat=Bread & grains | bakery flour cereal
    Cookie | biscuit snack treat
    Cake | birthday dessert bakery
    CakeSlice | dessert cake slice treat
    Cupcake | dessert bakery muffin treat
    Dessert | pudding sweets treat
    Donut | doughnut snack treat
    IceCreamCone=Ice cream | gelato dessert summer treat
    IceCreamBowl | sundae dessert frozen yogurt
    Popsicle=Ice lolly | popsicle summer treat
    Candy=Sweets | candy snacks confectionery
    Lollipop | sweets candy kids
    Popcorn | snacks cinema movie
    Apple=Fruit | apple fresh produce healthy groceries
    Banana | fruit fresh produce
    Cherry | fruit fresh berries
    Citrus | lemon orange lime fruit
    Grape | fruit wine vineyard
    Carrot=Vegetables | veg fresh produce groceries
    Broccoli | veg greens vegetables
    LeafyGreen=Greens | lettuce veg organic vegan
    Bean | beans legumes coffee beans
    Nut | nuts snacks almonds
    Vegan | plant based vegetarian leaf
    Microwave=Ready meals | microwave convenience frozen
  `,
  "Drinks": `
    Coffee | cafe latte espresso tea cup
    CupSoda=Soft drinks | soda takeaway cup fizzy juice
    GlassWater=Water | drink glass hydration
    Milk | dairy milk carton groceries
    Beer | pub bar pint alcohol
    Wine | alcohol bar restaurant glass
    Martini=Cocktails | bar drinks alcohol night out
    BottleWine=Wine bottle | alcohol off licence liquor
    Hop=Brewing | beer craft hops brewery
    CanSoda=Energy drinks | can soda fizzy
  `,
  "Shopping": `
    ShoppingCart | groceries supermarket trolley shopping
    ShoppingBasket | groceries market basket fresh
    ShoppingBag | retail shopping bag clothes mall
    Store=Shops | shop retail store local
    Handbag | bag purse accessories fashion
    PaperBag | takeaway shopping bag
    Tag | label price general other misc
    Tags | labels price sale
    Package | parcel delivery order online shopping
    PackageOpen=Unboxing | parcel delivery online order returns
    Truck=Delivery | shipping courier postage
    Barcode | product retail scan
    ScanBarcode=Self checkout | scan product supermarket
    Shirt=Clothing | clothes fashion apparel
    SportShoe=Shoes | trainers sneakers footwear
    Glasses | eyewear opticians spectacles
    Watch | accessories jewellery smartwatch
    Gem=Jewellery | jewelry diamond ring luxury
    Crown=Luxury | premium treat royal
    Backpack | bag school travel
    Umbrella | rain accessories
    Sticker | stickers stationery fun
    Box | storage boxes moving
    Boxes=Bulk buys | wholesale storage moving
    Warehouse=Wholesale | warehouse bulk storage
    BadgePercent=Discounts | sale coupon deal voucher
    TicketPercent=Vouchers | coupon discount promo code
    Percent | sale discount interest
  `,
  "Home": `
    House=Home | house housing rent mortgage
    HouseHeart=Home sweet home | house family housing
    HousePlus=Home improvement | house extension renovation
    HousePlug=Home energy | house electricity utilities
    HouseWifi=Smart home | house internet connected
    Houses=Property | properties real estate landlord
    Building=Apartment | flat building housing rent
    BuildingComplex=Building | office block property
    Hotel=Accommodation | hotel stay lodging
    Key=Rent | key landlord letting deposit
    KeyRound=Mortgage | keys rent home loan
    DoorOpen=Moving in | door move house
    DoorClosed=Door | entrance security
    Bed=Bedroom | bed furniture sleep mattress
    BedDouble=Bedding | bed linen mattress hotel
    Sofa=Furniture | sofa couch living room
    Armchair | furniture chair living room
    RockingChair | furniture chair relax
    Lamp | lighting furniture interior
    LampDesk=Desk lamp | lighting study office
    LampFloor=Floor lamp | lighting decor
    Bath=Bathroom | bath tub toiletries
    ShowerHead=Shower | bathroom water
    Toilet | bathroom toilet plumbing
    WashingMachine=Laundry | laundrette washing dry cleaning
    Refrigerator=Appliances | fridge white goods kitchen
    Blinds=Curtains | blinds window decor
    Fence=Garden | fence outdoor yard
    Shovel=Gardening | garden dig tools
    Hammer=DIY | tools repairs building
    Wrench=Repairs | maintenance tools fix plumber
    Drill=Tools | power tools diy
    Toolbox | tools maintenance handyman
    PaintRoller=Decorating | paint redecorate walls
    PaintBucket=Paint | decorating diy
    Construction=Renovation | building works construction
    HardHat=Builders | construction tradesman
    Ruler=Measure | ruler diy design
    Brush=Cleaning | brush cleaning supplies
    BrushCleaning=Cleaning supplies | cleaner household chores
    Broom | sweeping cleaning cleaner
    SprayCan=Household | spray cleaning products
    Mop | cleaning floor cleaner
    RobotVacuum=Vacuum | hoover cleaning appliance
    SoapDispenserDroplet=Toiletries | soap hand wash
    TowelRack=Towels | bathroom linen
    ShelvingUnit=Storage | shelves organisation ikea
    Mailbox=Post | mail letters postage
    Lock=Security | lock locksmith safe
    Cctv=Home security | camera alarm monitoring
    Bell=Doorbell | bell alerts
    Trash=Rubbish | bin waste trash council
    Recycle=Recycling | waste environment bins
  `,
  "Utilities": `
    Zap=Electricity | power energy bills utilities
    Flame=Gas & heating | gas heating boiler fire
    Droplet=Water | water bill utilities
    Droplets=Water & sewerage | water rates
    Faucet=Plumbing | tap water plumber
    Wifi=Internet | broadband wifi fibre
    Router | internet broadband modem
    Phone | phone landline bill
    Smartphone=Mobile phone | mobile cell contract sim
    CardSim=SIM card | mobile data plan
    Signal=Mobile data | signal network data
    Plug=Power | plug electricity socket
    PlugZap=EV charging | electric car charge
    Lightbulb=Lighting | bulb electricity ideas
    Thermometer=Heating | temperature thermostat
    Heater | heating radiator
    Fan=Cooling | fan air conditioning
    AirVent=Air conditioning | ac ventilation
    SolarPanel=Solar | solar panels energy renewable
    Battery | battery power
    BatteryCharging=Charging | charge battery power
    RadioTower=Broadcast | tv licence radio signal
    SatelliteDish=Satellite TV | dish cable tv
    UtilityPole=Power lines | electricity grid
    Gauge=Meter | meter reading gauge
    Cable | cable tv wires
  `,
  "Transport": `
    Car | car vehicle driving motoring
    CarFront=Vehicle | car motoring
    CarTaxiFront=Taxi | cab uber ride hailing
    CarBattery=Car maintenance | car battery mot service
    Fuel | petrol diesel gas station
    EvCharger | electric vehicle charging ev
    Bus | bus coach public transport
    BusFront=Coach | bus travel
    TrainFront=Train | rail commute metro subway
    TrainTrack=Railway | rail commute
    TramFront=Tram | light rail metro
    CableCar | cable car gondola
    Bike=Bicycle | cycling bike
    Motorbike | motorcycle scooter
    Scooter | e-scooter kick scooter
    Caravan | camper motorhome
    Truck=Van | truck moving removals
    Tractor | farm vehicle
    SquareParking=Parking | car park parking fees
    ParkingMeter | parking ticket meter
    TrafficCone=Roadworks | traffic cone
    Route=Commute | route journey trip
    Navigation=Navigation | sat nav gps directions
    MapPin=Location | place map pin
    Milestone=Toll | road toll milestone
    Signpost | directions road
    Ship | ferry boat cruise
    Sailboat=Boat | sailing yacht
    Anchor | boat marina harbour
    Plane | flights airline travel
    PlaneTakeoff=Flights | departures airport
    PlaneLanding=Arrivals | airport landing
    Helicopter | helicopter flight
    Rocket | rocket launch fast
  `,
  "Travel": `
    Luggage | suitcase travel holiday baggage
    BaggageClaim=Baggage | luggage airport
    TicketsPlane=Holidays | trip vacation booking
    Tent=Camping | tent outdoors festival
    TentTree=Campsite | camping glamping
    Mountain=Hiking | mountains outdoors trek
    MountainSnow=Ski trip | skiing snow mountains
    TreePalm=Tropical | palm beach
    Parasol=Sunbathing | beach umbrella
    Compass | explore adventure travel
    Globe=World travel | world international abroad
    Earth=Abroad | world global
    Map=Trips | map travel route
    MapPinned=Destination | map place
    Camera=Photography | camera holiday photos
    Binoculars=Sightseeing | birdwatching view
    IdCard=Passport & ID | visa id card travel documents
    Castle=Attractions | castle tourism sights
    FerrisWheel=Theme park | fair rides funfair
    RollerCoaster=Rides | theme park amusement
    Sunrise | morning travel
    Sunset | evening holiday
    Kayak | kayaking paddle water sports
    Shell=Seaside | beach shell coast
    Lighthouse=Coast | seaside lighthouse
    Bridge | city bridge travel
  `,
  "Health": `
    Heart=Health | heart health wellbeing
    HeartPulse=Medical | heart rate health hospital
    Activity=Wellness | health fitness pulse
    Stethoscope=Doctor | gp doctor medical check up
    Hospital | hospital clinic surgery
    Ambulance=Emergency | ambulance urgent care
    BriefcaseMedical=First aid | medical kit
    Cross=Medical cross | healthcare clinic
    Pill=Medicine | pills pharmacy prescription
    PillBottle=Prescriptions | pharmacy pills
    Tablets=Vitamins | supplements tablets
    Syringe=Vaccinations | injection jab vaccine
    IvBag=Treatment | hospital iv drip
    Bandage=Plasters | first aid injury
    Thermometer=Sick | temperature illness
    Brain=Mental health | therapy counselling mind
    Eye=Eye care | optician vision eyes
    Ear=Hearing | hearing aid ears
    Bone=Physio | physiotherapy bones chiropractor
    Dna | genetics tests
    Microscope=Lab tests | tests lab blood
    TestTube=Tests | blood test lab
    Accessibility | disability mobility care
    ShieldPlus=Health insurance | medical cover
    Toothbrush=Dentist | dental teeth oral
    FaceSlightlySmiling=Dental | dentist smile teeth
  `,
  "Fitness & sport": `
    Dumbbell=Gym | gym fitness weights membership
    BicepsFlexed=Strength | workout gym muscle
    PersonStanding=Yoga | yoga pilates stretching
    Footprints=Running | walking steps run
    Trophy | competition win sports
    Medal | sports race award
    Goal=Football | goal sports soccer
    Volleyball=Ball sports | volleyball sports ball
    Target=Darts | target archery aim
    Timer | stopwatch training race
    WavesLadder=Swimming | pool swim lido
    WavesHorizontal=Surfing | sea water waves
    Whistle=Sports club | coach referee club
    Flag=Golf | golf flag course
    Snowflake=Winter sports | skiing snow
    Sword=Fencing | martial arts
    BowArrow=Archery | bow arrow
  `,
  "Beauty & care": `
    Sparkles=Personal care | beauty pamper sparkle
    Scissors=Haircut | barber hairdresser salon
    Sparkle=Beauty | makeup cosmetics glow
    WandSparkles=Makeup | cosmetics beauty
    TubeLotion=Skincare | lotion cream moisturiser
    Flower=Spa | spa massage relax
    Flower2=Nails | manicure beauty
    MirrorRound=Salon | mirror beauty
    Feather=Self care | soft gentle
    Hand=Manicure | nails hands
    ToothbrushSparkles=Hygiene | toiletries teeth
  `,
  "Kids & family": `
    Baby | baby nappies childcare newborn
    Users=Family | family people household
    UsersRound=Friends | friends group social
    User=Me | personal self
    UserRound=Person | individual partner
    UserPlus=New member | baby new family
    Puzzle=Toys | toys games puzzles
    ToyBrick=Lego | toys bricks
    Blocks=Kids toys | building blocks
    Shapes=Playgroup | nursery shapes
    Balloon=Kids party | balloon party birthday
    School | school fees uniform
    Rabbit=Kids | bunny cute
    Ghost=Halloween | costume spooky
    Drama=Kids clubs | theatre drama club
    Handshake=Pocket money | allowance agreement deal
  `,
  "Pets & animals": `
    Dog | dog pets vet walking
    Cat | cat pets vet
    PawPrint=Pets | pet care vet supplies
    Bird | bird pets feed
    FishSymbol=Aquarium | fish tank pets
    Rat=Small pets | hamster rodent
    Turtle | reptile pet tortoise
    Squirrel | wildlife nature
    Snail | slow garden
    Worm | fishing bait garden
    Panda | zoo animals
    Bug=Pest control | insects bugs exterminator
    Birdhouse | bird feeder garden
  `,
  "Education": `
    GraduationCap=Education | tuition university college degree
    University | uni campus college
    BookOpen=Books | reading study books
    Book | book textbook
    BookBookmark=Course books | study reading
    BookHeart=Reading | novels book club
    BookHeadphones=Audiobooks | audible listening
    Library | library books
    LibraryBig=Library fees | library
    Notebook | notes stationery
    NotebookPen=Stationery | notebook writing school supplies
    Pencil | stationery drawing
    PenLine=Pens | writing stationery
    Calculator | maths accounting tax
    Presentation=Lessons | classes teaching training
    Lectern=Lectures | talks seminars
    FlaskConical=Science | chemistry lab
    Atom=Physics | science
    Languages | language lessons translation
    Brain | learning mind
    Award=Certificates | award achievement qualifications
    ScrollText=Diploma | certificate scroll
    Newspaper | news subscription paper magazine
    Scroll | history documents
  `,
  "Work & business": `
    ClipboardCheck=Admin | checklist paperwork done
    Briefcase=Work | job salary employment office
    BriefcaseBusiness=Business | company self employed
    Laptop=Freelance | laptop remote work side hustle
    Factory | manufacturing industry
    BuildingComplex=Office | company workplace
    ChartLine=Growth | business revenue
    Handshake=Clients | deal partnership contract
    IdCardLanyard=Employee | badge work id
    UserCheck=Hiring | recruitment staff
    Calendar | schedule events
    CalendarCheck=Appointments | booking schedule
    CalendarClock=Recurring | monthly scheduled payment
    Clock=Hours | time timesheet overtime
    Mail=Email | post mail letters
    Inbox | inbox mail
    Printer | printing office
    Paperclip=Office supplies | stationery clip
    FileText=Documents | paperwork invoices
    Folder | files records
    ClipboardList=Tasks | checklist admin
    Stamp | postage stamp official
    Signature=Contracts | sign agreement
    Megaphone=Marketing | advertising ads promotion
    Network | networking connections
    Rocket=Startup | launch business
    Lightbulb=Ideas | innovation side project
  `,
  "Tech": `
    MonitorPlay=Online video | streaming youtube video
    TabletSmartphone=Gadgets | phone tablet devices
    Monitor=Computer | desktop pc monitor screen
    Tablet | ipad tablet device
    Tv | television tv streaming
    TvMinimalPlay=Streaming | netflix tv subscription
    Headphones | music audio earbuds
    Speaker | audio sound speaker
    Gamepad2=Gaming | video games console
    Keyboard | computer keyboard
    Mouse | computer mouse
    Cpu=Hardware | computer parts
    HardDrive=Storage devices | drive backup
    Server=Hosting | server web hosting
    Cloud=Cloud storage | icloud dropbox backup
    Bot=AI tools | ai chatbot assistant
    Code=Software | code developer apps
    Terminal=Developer tools | coding software
    Database | data hosting
    AppWindow=Apps | software applications
    Usb=Accessories | cables usb gadgets
    Bluetooth | wireless gadgets
    Webcam | camera video calls
    Projector | home cinema projector
    Radio | radio audio
    Drone | drone gadgets
    Microchip=Electronics | gadgets chips
    MonitorSmartphone=Devices | gadgets electronics
    MemoryStick=Memory | usb stick storage
    Printer=Printing | ink printer
  `,
  "Entertainment": `
    Film=Movies | cinema film movies
    Clapperboard=Cinema | movies film
    Music | music concerts spotify
    Music2=Concerts | live music gig
    Mic=Karaoke | microphone singing
    MicVocal=Singing | vocals lessons
    MicSignal=Podcast | podcasts audio
    Gamepad=Video games | console games
    Joystick=Arcade | games arcade
    Dices=Board games | dice games gambling
    Dice5=Games night | dice board games
    Spade=Cards | poker cards
    Club=Card games | cards poker
    Ticket=Events | tickets concerts shows
    Tickets=Shows | tickets theatre
    TicketCheck=Bookings | reserved tickets
    Theater=Theatre | theater shows plays
    PartyPopper=Parties | party celebration night out
    Guitar | music instrument lessons
    Piano | music instrument lessons
    Drum | music drums instrument
    Spotlight=Live shows | stage events
    Star=Favourites | favorite star special
    Swords=Fantasy | games swords
    Skull=Spooky | halloween goth
    Popcorn=Movie night | cinema snacks
  `,
  "Hobbies & creative": `
    Palette=Art | art painting creative supplies
    Paintbrush=Painting | painting art crafts
    PenTool=Design | design graphics creative
    Aperture=Photo gear | camera lens photography
    Image=Prints | photos pictures framing
    Spool=Sewing | sewing thread knitting crafts
    Origami=Crafts | paper crafts hobby
    FishingRod=Fishing | angling fishing
    FishingHook=Angling | fishing tackle
    Sprout=Plants | plants seedlings garden
    PlantPot=House plants | pot plants indoor garden
    Telescope=Astronomy | stars space
    ChessKnight=Chess | chess board games
    Axe=Woodwork | woodworking carpentry
    Pickaxe=Mining | minecraft dig
    Anvil=Metalwork | blacksmith crafts
    Amphora=Pottery | ceramics clay
    Scissors=Crafts & cutting | crafts
    Camera=Photos | photography hobby
  `,
  "Nature & weather": `
    Sun=Summer | sun sunshine weather
    Moon=Night | moon sleep evening
    Cloud=Weather | cloud cloudy
    CloudRain=Rain | rain weather umbrella
    CloudSnow=Snow | winter weather
    Snowflake=Winter | snow cold christmas
    Rainbow | rainbow pride hope
    Wind | wind weather
    Leaf=Eco | nature green environment
    TreeDeciduous=Trees | nature park tree
    TreePine=Christmas tree | pine forest xmas
    Trees=Forest | woods nature
    Rose=Flowers | florist roses valentine
    Shrub=Garden plants | bush garden
    Clover=Luck | clover lucky irish
    Earth=Planet | environment climate
    Stone=Rocks | stone landscaping
    Tornado=Storm | weather insurance
  `,
  "Finance & money": `
    Undo2=Refunds & returns | refund return money back
    CirclePlus=Extra income | other income additional plus
    Send=Money sent | remittance transfer send abroad
    Hourglass=Pending | waiting deferred later
    AlarmClock=Late fees | overdue reminder deadline
    OctagonAlert=Penalties | fines charges overdraft warning
    BadgeCheck=Verified | approved check
    Wallet | wallet cash spending money
    WalletCards=Cards wallet | cards wallet
    WalletMinimal=Pocket money | wallet allowance
    CreditCard=Credit card | card debt payment
    Banknote=Cash | money notes cash
    BanknoteArrowUp=Income | cash in money earned
    BanknoteArrowDown=Withdrawals | cash out atm
    Coins | coins change money
    HandCoins=Payments | pay give money tips
    PiggyBank=Savings | savings piggy bank save
    Landmark=Bank | bank finance government tax
    Vault=Emergency fund | safe vault savings
    Receipt=Bills | receipt bills invoice
    ReceiptText=Invoices | invoice statement receipt
    ReceiptPoundSterling=Pound bills | gbp receipt
    ReceiptEuro=Euro bills | eur receipt
    ChartPie=Budget | pie chart budget allocation
    ChartColumnIncreasing=Investments | stocks shares portfolio
    ChartCandlestick=Trading | stocks trading crypto
    TrendingUp=Returns | growth investments gains
    TrendingDown=Losses | decline drop
    DollarSign=Dollars | usd money
    Euro | eur money
    PoundSterling=Pounds | gbp money
    IndianRupee=Rupees | inr money
    JapaneseYen=Yen | jpy money
    SwissFranc=Francs | chf money
    Bitcoin=Crypto | bitcoin cryptocurrency
    BadgeDollarSign=Fees | charges fees
    CircleDollarSign=Money | cash money
    Scale=Legal | law solicitor legal fees
    Gavel=Fines | court fine penalty legal
    Shield=Insurance | insurance cover protection
    ShieldCheck=Protection | insurance warranty
    LifeBuoy=Safety net | emergency support
    ArrowLeftRight=Transfers | transfer move money
    Repeat=Subscriptions | recurring repeat subscription
    RefreshCw=Refunds | refund cashback reimbursement
    Calculator=Tax | tax accountant
    FileSpreadsheet=Accounts | spreadsheet bookkeeping
    Goal=Goals | target savings goal
  `,
  "Gifts & celebrations": `
    Gift | gift present birthday christmas
    Cake=Birthdays | birthday cake party
    HeartHandshake=Charity | donation giving charity
    HandHeart=Donations | giving charity kindness
    Ribbon=Causes | awareness charity ribbon
    CalendarHeart=Anniversary | valentines date
    Candy=Treats | sweets
    CandyCane=Christmas | xmas holiday festive
    Wine=Celebrations | toast drinks
  `,
  "Community & faith": `
    Church | church tithe faith religion
    Mosque | mosque zakat faith religion
    HandHelping=Volunteering | help community support
    Vote=Politics | voting elections
    Megaphone=Campaigns | activism causes
    Landmark=Government | council tax government
    Flag=Clubs | membership society
    Sprout=Community garden | allotment growing
    Users=Community | groups membership
    Hospital=Care | care home support
  `,
  "Other": `
    Star | star favourite special
    Plus=Add | plus extra new other
    Bookmark | saved reminder
    CircleQuestionMark=Unknown | question unsure other
    Circle | circle simple
    Hexagon | shape simple
    Diamond | shape diamond
    Infinity=Ongoing | forever unlimited
    Hash=Misc | number hash other
    AtSign=Online | email internet
    Bell=Reminders | notifications alerts
    Archive | archive old storage
    Layers | layers multiple
    Pin | pinned important
    Anchor=Stability | steady
    Cigarette=Smoking | cigarettes tobacco vape
    Cannabis | cbd
    Trophy=Rewards | prizes winnings
    Sparkle=Other | misc magic
  `,
};

function splitWords(name: string): string {
  const words = name.replace(/([a-z])([A-Z0-9])/g, "$1 $2").replace(/([A-Z])([A-Z][a-z])/g, "$1 $2");
  return words.charAt(0) + words.slice(1).toLowerCase();
}

function build(): IconEntry[] {
  const seen = new Set<string>();
  const out: IconEntry[] = [];
  for (const [group, block] of Object.entries(RAW)) {
    for (const line of block.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const [head = "", kw = ""] = trimmed.split("|");
      const [rawName = "", rawLabel] = head.split("=");
      const name = rawName.trim();
      if (!name || seen.has(name)) continue;
      seen.add(name);
      const label = rawLabel?.trim() || splitWords(name);
      out.push({
        key: `Icon${name}`,
        name,
        label,
        keywords: kw.trim().toLowerCase().split(/\s+/).filter(Boolean),
        group,
      });
    }
  }
  return out;
}

export const ICON_CATALOGUE: readonly IconEntry[] = build();

export const ICON_GROUPS: readonly string[] = Object.keys(RAW);

export const ICON_CATALOGUE_BY_NAME: ReadonlyMap<string, IconEntry> = new Map(
  ICON_CATALOGUE.map((e) => [e.name, e])
);
