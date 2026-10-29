/**
 * Curated emoji for category avatars, grouped, each with search keywords. Data only (strings), loaded
 * on demand by the avatar picker. Avatars themselves render emoji straight from the stored key
 * ("emoji:🍕"), so nothing here is needed to display a category.
 *
 * Line format inside each group: `<emoji> <label words> | <extra keywords>`
 * The first word(s) before "|" form the label; everything is searchable.
 */

export interface EmojiEntry {
  /** Stored key, e.g. "emoji:🍕". */
  key: string;
  emoji: string;
  label: string;
  keywords: string[];
  group: string;
}

const RAW: Record<string, string> = {
  "Food & drink": `
    🛒 Groceries | supermarket trolley shopping cart food shop
    🧺 Basket | groceries market picnic laundry
    🍎 Apple | fruit fresh produce healthy
    🍌 Banana | fruit fresh produce
    🍇 Grapes | fruit wine
    🍓 Strawberry | fruit berries
    🍊 Orange | fruit citrus
    🍋 Lemon | fruit citrus
    🍉 Watermelon | fruit summer
    🍑 Peach | fruit
    🍍 Pineapple | fruit tropical
    🥑 Avocado | fruit brunch healthy
    🥕 Carrot | vegetables veg
    🥦 Broccoli | vegetables veg greens
    🥬 Leafy greens | salad lettuce vegetables
    🍅 Tomato | vegetables
    🥔 Potato | vegetables
    🌽 Corn | vegetables
    🍄 Mushroom | vegetables
    🧄 Garlic | cooking
    🌶️ Chilli | spicy hot pepper
    🥜 Peanuts | nuts snacks
    🍞 Bread | bakery loaf
    🥐 Croissant | bakery pastry breakfast
    🥖 Baguette | bakery bread french
    🥯 Bagel | bakery breakfast
    🥞 Pancakes | breakfast brunch
    🧇 Waffle | breakfast brunch
    🧀 Cheese | dairy deli
    🥚 Egg | eggs breakfast
    🍳 Cooking | breakfast fried egg kitchen
    🥓 Bacon | breakfast meat
    🥩 Steak | meat butcher beef
    🍗 Chicken | meat poultry drumstick
    🍖 Meat | bbq ribs butcher
    🌭 Hot dog | fast food
    🍔 Burger | fast food takeaway hamburger
    🍟 Fries | chips fast food takeaway
    🍕 Pizza | takeaway italian
    🥪 Sandwich | lunch deli
    🌮 Taco | mexican takeaway
    🌯 Burrito | mexican takeaway wrap
    🥙 Kebab | takeaway wrap pitta
    🥗 Salad | healthy lunch
    🍝 Pasta | spaghetti italian
    🍜 Noodles | ramen asian takeaway
    🍲 Stew | soup hotpot
    🍛 Curry | indian takeaway rice
    🍣 Sushi | japanese
    🍱 Bento | lunch box japanese
    🥟 Dumpling | chinese dim sum
    🍤 Prawn | seafood shrimp tempura
    🦞 Lobster | seafood
    🐟 Fish | seafood fishmonger
    🍚 Rice | asian grains
    🥘 Paella | pan cooking
    🫕 Fondue | cheese dinner
    🥫 Tinned food | canned pantry cupboard
    🧂 Salt | seasoning pantry
    🍿 Popcorn | cinema snacks movie
    🍩 Doughnut | donut treat snack
    🍪 Cookie | biscuit snack
    🎂 Birthday cake | birthday party
    🍰 Cake | dessert treat
    🧁 Cupcake | dessert bakery
    🥧 Pie | dessert bakery
    🍫 Chocolate | sweets treat
    🍬 Sweets | candy treat
    🍭 Lollipop | candy kids
    🍦 Ice cream | dessert summer
    🍨 Gelato | ice cream dessert
    🍯 Honey | pantry
    ☕ Coffee | cafe latte tea hot drink
    🍵 Tea | green tea matcha cafe
    🧋 Bubble tea | boba drink
    🥤 Soft drink | soda takeaway cup
    🧃 Juice | juice box kids
    🥛 Milk | dairy
    🍼 Baby milk | formula bottle baby
    🍺 Beer | pub pint alcohol
    🍻 Cheers | pub drinks friends round
    🍷 Wine | alcohol restaurant
    🥂 Champagne | celebration toast prosecco
    🍸 Cocktail | bar martini night out
    🍹 Tropical drink | cocktail holiday
    🥃 Whisky | spirits liquor
    🍾 Bubbly | celebration bottle
    🧉 Mate | drink
    🍽️ Dining | restaurant eating out plate
    🍴 Cutlery | dining restaurant food
    🥡 Takeaway | takeout delivery chinese
    🧑‍🍳 Chef | cooking meal kit
  `,
  "Shopping": `
    🛍️ Shopping | bags retail mall
    🏬 Department store | shopping mall
    🏪 Corner shop | convenience store
    🛒 Trolley | supermarket
    🏷️ Price tag | label sale
    💳 Card | credit debit payment
    🧾 Receipt | bill invoice
    📦 Parcel | package delivery online order
    🚚 Delivery | courier shipping
    👕 T-shirt | clothes clothing
    👔 Shirt | work clothes
    👖 Jeans | clothes trousers
    👗 Dress | clothes fashion
    🧥 Coat | jacket clothes winter
    🧣 Scarf | winter accessories
    🧤 Gloves | winter accessories
    🧦 Socks | clothes
    👙 Swimwear | bikini holiday
    👚 Blouse | clothes
    👟 Trainers | shoes sneakers
    👠 Heels | shoes
    👢 Boots | shoes
    👞 Shoes | formal
    🩴 Flip flops | sandals summer
    👜 Handbag | bag accessories
    👛 Purse | wallet accessories
    🎒 Backpack | bag school
    🧳 Suitcase | luggage travel
    👓 Glasses | opticians eyewear
    🕶️ Sunglasses | summer accessories
    ⌚ Watch | accessories jewellery
    💍 Ring | jewellery wedding engagement
    💎 Gem | jewellery diamond luxury
    👑 Crown | luxury treat
    🎩 Hat | accessories
    🧢 Cap | hat accessories
    ☂️ Umbrella | rain
    🪞 Mirror | home decor
    🛋️ Sofa | furniture
    🪑 Chair | furniture
    🛏️ Bed | furniture bedroom
    🧸 Teddy bear | toys kids
    🎁 Gift | present
    🪅 Piñata | party kids
    💐 Bouquet | flowers florist
    🌹 Rose | flowers valentine
    🕯️ Candle | home decor
    🪴 Pot plant | house plant garden centre
    🧴 Lotion | toiletries skincare
    🧼 Soap | toiletries hygiene
    🪥 Toothbrush | toiletries dental
    🧻 Toilet roll | household essentials
    🧽 Sponge | cleaning household
    🧹 Broom | cleaning household
    🧺 Laundry | washing basket
  `,
  "Home": `
    🏠 Home | house rent mortgage housing
    🏡 House & garden | home family
    🏘️ Neighbourhood | houses property
    🏢 Office block | building apartment
    🏚️ Fixer upper | renovation old house
    🏗️ Building work | construction renovation
    🔑 Keys | rent landlord deposit
    🗝️ Old key | mortgage
    🚪 Door | moving
    🪟 Window | home glazing
    🛁 Bath | bathroom
    🚿 Shower | bathroom water
    🚽 Toilet | bathroom plumbing
    🧯 Fire extinguisher | safety
    🔧 Spanner | repairs maintenance tools
    🔨 Hammer | diy tools
    🪛 Screwdriver | diy tools
    🪚 Saw | diy woodwork
    🧰 Toolbox | repairs tools
    🪜 Ladder | diy
    🖌️ Paintbrush | decorating painting
    🎨 Paint palette | decorating art
    🧱 Bricks | building construction
    🪵 Firewood | logs fuel heating
    💡 Light bulb | electricity energy ideas
    🔌 Plug | electricity power
    🔋 Battery | power charging
    ⚡ Electricity | power energy bills
    🔥 Gas | heating fire boiler
    💧 Water | water bill
    🌡️ Thermostat | heating temperature
    ❄️ Air con | cooling
    📶 Wi-Fi | internet broadband
    📺 TV | television licence
    📡 Satellite | tv dish
    ☎️ Landline | phone
    📱 Mobile | phone contract
    🗑️ Bin | rubbish waste council
    ♻️ Recycling | waste environment
    🪣 Bucket | cleaning
    🛠️ Tools | maintenance diy
    🏡 Garden | home outdoor
    🌱 Seedling | garden plants
    🌻 Sunflower | garden
    🪴 House plant | indoor plants
    🛋️ Living room | furniture sofa
    🧺 Washing | laundry
    🧊 Freezer | ice cold
    🔒 Security | lock alarm
    📬 Post | mail letters
  `,
  "Transport & travel": `
    🚗 Car | driving motoring vehicle
    🚙 SUV | car vehicle
    🚕 Taxi | cab uber ride
    🚌 Bus | public transport
    🚎 Trolleybus | bus
    🚐 Minibus | van
    🚚 Van | moving removals
    🛻 Pickup | truck
    🏍️ Motorbike | motorcycle
    🛵 Moped | scooter
    🛴 Scooter | e-scooter kick
    🚲 Bike | bicycle cycling
    🚆 Train | rail commute
    🚇 Metro | underground subway tube
    🚊 Tram | light rail
    🚝 Monorail | train
    🚄 High-speed train | rail travel
    ⛽ Fuel | petrol diesel gas station
    🔋 EV charge | electric car
    🅿️ Parking | car park
    🚦 Traffic lights | driving
    🚧 Roadworks | construction
    🛣️ Motorway | road toll
    🚢 Ship | cruise ferry
    ⛴️ Ferry | boat
    ⛵ Sailing | boat yacht
    🚤 Speedboat | boat
    ✈️ Flight | plane airline travel
    🛫 Departure | flights airport
    🛬 Arrival | flights airport
    🚁 Helicopter | flight
    🚀 Rocket | space launch
    🗺️ Map | trip travel
    🧭 Compass | adventure explore
    🌍 Globe | world travel abroad
    🏖️ Beach | holiday seaside
    🏝️ Island | holiday tropical
    🏔️ Mountains | hiking skiing
    ⛺ Camping | tent festival
    🏕️ Campsite | camping outdoors
    🏨 Hotel | accommodation stay
    🛎️ Concierge | hotel service
    🎢 Theme park | rides roller coaster
    🎡 Ferris wheel | fair funfair
    🗽 Sightseeing | new york landmark tourism
    🗼 Tower | paris tourism
    🏰 Castle | tourism history
    🛂 Passport | visa border
    🎫 Ticket | travel pass
    🧳 Luggage | suitcase baggage
  `,
  "Health & care": `
    ❤️ Health | heart love wellbeing
    🩺 Doctor | gp medical check up
    🏥 Hospital | clinic
    🚑 Ambulance | emergency
    💊 Medicine | pills pharmacy prescription
    💉 Vaccine | injection jab
    🩹 Plaster | first aid bandage
    🩻 X-ray | scan medical
    🦷 Dentist | dental teeth
    👁️ Eye test | optician
    👂 Hearing | ears
    🧠 Mental health | therapy mind brain
    🫀 Cardio | heart health
    🫁 Lungs | breathing health
    🦴 Physio | bones chiropractor
    🧘 Yoga | meditation mindfulness
    💆 Massage | spa relax
    💇 Haircut | hairdresser barber salon
    💅 Nails | manicure beauty
    💄 Makeup | cosmetics beauty lipstick
    🧴 Skincare | lotion beauty
    🪒 Razor | shaving grooming
    🛀 Pamper | bath spa self care
    😴 Sleep | rest
    🌿 Herbal | natural remedies
    🩸 Blood test | donation
    ♿ Accessibility | disability care
    🤒 Sick | illness
    🧪 Lab test | tests
    🌡️ Temperature | ill fever
  `,
  "People & family": `
    👶 Baby | newborn nappies childcare
    🧒 Child | kids
    👧 Girl | daughter kids
    👦 Boy | son kids
    👨‍👩‍👧 Family | household parents kids
    👪 Family | household
    👫 Couple | partner date
    💑 Date night | couple romance
    💏 Romance | love
    👵 Grandma | grandparents family
    👴 Grandpa | grandparents family
    🧑‍🎓 Student | university school
    🧑‍🏫 Teacher | tutor lessons
    🧑‍💼 Office worker | work job
    🧑‍💻 Developer | work freelance laptop
    🧑‍🔧 Mechanic | repairs car
    🧑‍⚕️ Health worker | doctor nurse
    🧑‍🎨 Artist | creative
    👷 Builder | construction tradesman
    🤝 Handshake | deal agreement
    🙏 Thanks | gratitude prayer
    🫶 Love | care kindness
    💪 Strong | gym fitness
    🎓 Graduation | education university degree
    🏫 School | fees uniform
    📚 Books | reading study
    ✏️ Pencil | stationery school
    🖍️ Crayon | kids art
    🧩 Puzzle | toys games
    🪀 Yo-yo | toys
    🪁 Kite | toys outdoors
    🎈 Balloon | party kids
    🍼 Baby bottle | formula feeding
    🧷 Nappy pin | baby
    🎠 Carousel | kids fun
    👰 Wedding | bride marriage
    🤵 Groom | wedding suit
    💒 Wedding venue | marriage church
    🥳 Party | celebrate
    😊 Happy | smile joy
  `,
  "Animals & nature": `
    🐶 Dog | puppy pets vet
    🐕 Dog walk | pets
    🐱 Cat | kitten pets vet
    🐈 Cat | pets
    🐾 Pets | paw prints pet care
    🐰 Rabbit | bunny pets
    🐹 Hamster | pets
    🐭 Mouse | pets
    🐦 Bird | budgie pets
    🦜 Parrot | bird pets
    🐠 Fish | aquarium pets
    🐢 Tortoise | turtle pets
    🦎 Lizard | reptile pets
    🐍 Snake | reptile
    🐴 Horse | riding equestrian
    🐄 Cow | farm
    🐑 Sheep | farm
    🐔 Chicken | hens farm
    🐝 Bee | honey garden
    🦋 Butterfly | nature
    🐞 Ladybird | garden
    🦊 Fox | wildlife
    🐻 Bear | teddy
    🐼 Panda | zoo
    🦁 Lion | zoo
    🐘 Elephant | zoo
    🦄 Unicorn | magic fun
    🐳 Whale | sea
    🦴 Bone | dog treats
    🌳 Tree | nature park
    🌲 Pine tree | forest
    🌴 Palm tree | tropical holiday
    🌵 Cactus | desert plant
    🌸 Blossom | spring flowers
    🌷 Tulip | flowers spring
    🌼 Daisy | flowers
    🍀 Four leaf clover | luck
    🍁 Maple leaf | autumn
    🍂 Autumn leaves | fall
    🌊 Wave | sea surf
    ☀️ Sun | summer weather
    🌙 Moon | night
    ⭐ Star | favourite
    🌈 Rainbow | pride hope
    ☔ Rain | umbrella weather
    ⛄ Snowman | winter christmas
    🔥 Fire | hot
    🌍 Earth | planet environment
    🌏 World | international
  `,
  "Activities & hobbies": `
    🏋️ Gym | weights fitness membership
    🏃 Running | jogging race
    🚴 Cycling | bike
    🏊 Swimming | pool
    🧗 Climbing | bouldering
    ⚽ Football | soccer sports
    🏀 Basketball | sports
    🏈 American football | sports
    ⚾ Baseball | sports
    🎾 Tennis | sports racket
    🏐 Volleyball | sports
    🏉 Rugby | sports
    🏓 Table tennis | ping pong
    🏸 Badminton | sports
    🏒 Hockey | sports
    ⛳ Golf | sports course
    🎳 Bowling | sports
    🥊 Boxing | martial arts
    🥋 Martial arts | karate judo
    ⛷️ Skiing | snow winter
    🏂 Snowboarding | snow winter
    🛹 Skateboard | sports
    🏄 Surfing | sea
    🎣 Fishing | angling
    🏇 Horse riding | equestrian
    🧘 Pilates | yoga stretch
    🏆 Trophy | win prize
    🥇 Gold medal | win
    🎮 Gaming | video games console
    🕹️ Arcade | games joystick
    🎲 Board games | dice
    ♟️ Chess | board games
    🃏 Cards | poker
    🎰 Slots | casino gambling
    🎯 Darts | target
    🎳 Ten-pin | bowling
    🎬 Movies | cinema film
    🎥 Film | video
    📽️ Projector | cinema
    🎭 Theatre | shows drama
    🎤 Karaoke | singing
    🎧 Music | headphones streaming
    🎵 Song | music
    🎶 Concert | music gig
    🎸 Guitar | music lessons
    🎹 Piano | music lessons
    🥁 Drums | music
    🎻 Violin | music lessons
    🎺 Trumpet | music
    🎷 Saxophone | music
    🎨 Art | painting creative
    🖼️ Framed art | gallery prints
    📷 Photography | camera
    🧶 Knitting | yarn crafts
    🧵 Sewing | thread crafts
    ✂️ Crafts | scissors
    🪡 Needlework | sewing
    📖 Reading | book
    📝 Writing | notes journal
    🎟️ Tickets | events admission
    🎪 Circus | festival events
    🎉 Party | celebration night out
    🎊 Confetti | celebration
    🎄 Christmas | xmas holiday
    🎃 Halloween | pumpkin
    🎆 Fireworks | celebration new year
    🪔 Diwali | lamp festival
    🧧 Red envelope | lunar new year gift money
    🎑 Festival | moon celebration
    🏕️ Outdoors | camping
    🥾 Hiking | walking boots
    🌿 Gardening | plants herbs
  `,
  "Objects & tech": `
    💻 Laptop | computer work freelance
    🖥️ Computer | desktop pc
    ⌨️ Keyboard | computer
    🖱️ Mouse | computer
    🖨️ Printer | printing ink
    📱 Phone | mobile smartphone
    📲 Apps | phone app store
    ☁️ Cloud | storage backup icloud
    💾 Software | save disk
    💿 CD | music
    📀 DVD | films
    📼 Video | tape
    📸 Camera | photos
    🎙️ Podcast | microphone
    📻 Radio | audio
    🔊 Speaker | audio
    🎮 Console | gaming
    ⌚ Smartwatch | wearable
    🔦 Torch | flashlight
    🔭 Telescope | astronomy
    🔬 Microscope | science lab
    🧲 Magnet | science
    ⚙️ Settings | gear cog
    🔩 Nuts & bolts | hardware
    🧮 Abacus | maths accounting
    📅 Calendar | schedule
    🗓️ Planner | schedule monthly
    ⏰ Alarm | clock reminder
    ⏳ Hourglass | pending waiting
    ⌛ Time | deadline
    📌 Pin | important
    📎 Paperclip | office supplies
    📏 Ruler | stationery
    🖊️ Pen | stationery
    🗂️ Files | admin paperwork
    📁 Folder | documents
    📄 Document | paperwork
    📰 Newspaper | news subscription
    🗞️ Magazine | news
    ✉️ Letter | post mail
    📮 Post box | postage
    📧 Email | mail
    🔔 Notifications | bell reminders
    🏮 Lantern | decor
    🧯 Safety | extinguisher
    🛡️ Shield | insurance protection
    🔐 Lock & key | security
    🪪 ID card | identity licence
    🧳 Travel case | luggage
    💼 Briefcase | work job salary office
    🏭 Factory | industry manufacturing
    🖇️ Office | stationery admin
    📊 Chart | stats report
    📈 Growth | investments trending up
    📉 Decline | losses trending down
    🗄️ Filing cabinet | records
    🤖 Robot | ai tech
    🛰️ Satellite | space tv
  `,
  "Money & symbols": `
    💰 Money bag | savings wealth
    💵 Dollars | cash notes usd
    💶 Euros | cash notes eur
    💷 Pounds | cash notes gbp
    💴 Yen | cash notes jpy
    💸 Money out | spending flying money
    🪙 Coins | change cash
    💳 Credit card | debt payment
    🏦 Bank | savings finance
    🏧 ATM | cash withdrawal
    🐷 Piggy bank | savings pig
    🧾 Bills | receipt invoice
    💹 Stocks | investments market
    📈 Investments | growth trending up
    🏛️ Government | tax council
    ⚖️ Legal | law scales solicitor
    🧮 Tax | accounting maths
    🔁 Recurring | subscription repeat
    🔄 Refund | return cashback
    ↩️ Return | refund
    ➕ Extra | add plus income
    ➖ Minus | deduction
    💯 Bonus | perfect score
    🎯 Goal | target savings
    🆘 Emergency | help sos
    ⚠️ Warning | alert caution
    ⛔ Blocked | stop no entry
    ✅ Done | paid check
    ❌ Cancel | cancelled
    ❓ Unknown | question other
    ❗ Important | urgent
    💲 Dollar sign | money usd
    ⭐ Favourite | star
    🌟 Special | glowing star
    ✨ Sparkles | special treat
    💖 Love | heart
    💙 Blue heart | charity
    💚 Green heart | eco
    🧡 Orange heart | charity
    💜 Purple heart | love
    🤍 White heart | kindness
    🖤 Black heart | love
    🔖 Bookmark | saved
    🏷️ Label | tag other
    🔗 Link | connected
    ♾️ Infinity | ongoing
    🔴 Red | dot circle
    🟠 Orange | dot circle
    🟡 Yellow | dot circle
    🟢 Green | dot circle
    🔵 Blue | dot circle
    🟣 Purple | dot circle
    🟤 Brown | dot circle
    ⚫ Black | dot circle
    🟥 Red square | shape
    🟩 Green square | shape
    🟦 Blue square | shape
    🔶 Diamond | shape orange
    🔷 Blue diamond | shape
    ⛪ Church | faith religion tithe
    🕌 Mosque | faith religion zakat
    🕍 Synagogue | faith religion
    🛕 Temple | faith religion hindu
    ☪️ Crescent | islam faith
    ✝️ Cross | christian faith
    ✡️ Star of David | jewish faith
    🕉️ Om | hindu faith
    ☮️ Peace | charity
    🎗️ Ribbon | charity awareness causes
    🤲 Giving | charity donation
    🗳️ Vote | politics elections
  `,
  "Flags": `
    🇬🇧 United Kingdom | uk britain england gbp
    🇮🇪 Ireland | irish eur
    🇺🇸 United States | usa america usd
    🇨🇦 Canada | cad
    🇦🇺 Australia | aud
    🇳🇿 New Zealand | nzd
    🇪🇺 European Union | eu europe eur
    🇫🇷 France | french eur
    🇩🇪 Germany | german eur
    🇪🇸 Spain | spanish eur
    🇮🇹 Italy | italian eur
    🇵🇹 Portugal | eur
    🇳🇱 Netherlands | dutch eur
    🇧🇪 Belgium | eur
    🇸🇪 Sweden | swedish sek
    🇳🇴 Norway | norwegian nok
    🇩🇰 Denmark | danish dkk
    🇫🇮 Finland | finnish eur
    🇨🇭 Switzerland | swiss chf
    🇦🇹 Austria | eur
    🇵🇱 Poland | polish pln
    🇬🇷 Greece | greek eur
    🇹🇷 Turkey | turkish try
    🇮🇳 India | indian inr
    🇵🇰 Pakistan | pkr
    🇧🇩 Bangladesh | bdt
    🇱🇰 Sri Lanka | lkr
    🇨🇳 China | chinese cny
    🇯🇵 Japan | japanese jpy
    🇰🇷 South Korea | korean krw
    🇵🇭 Philippines | php
    🇸🇬 Singapore | sgd
    🇦🇪 UAE | dubai emirates aed
    🇿🇦 South Africa | zar
    🇳🇬 Nigeria | ngn
    🇰🇪 Kenya | kes
    🇧🇷 Brazil | brl
    🇲🇽 Mexico | mxn
    🏳️‍🌈 Pride | rainbow lgbt
    🏁 Finish | racing chequered
  `,
};

function build(): EmojiEntry[] {
  const seen = new Set<string>();
  const out: EmojiEntry[] = [];
  for (const [group, block] of Object.entries(RAW)) {
    for (const line of block.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const space = trimmed.indexOf(" ");
      if (space < 0) continue;
      const emoji = trimmed.slice(0, space);
      if (seen.has(emoji)) continue;
      seen.add(emoji);
      const [label = "", kw = ""] = trimmed.slice(space + 1).split("|");
      out.push({
        key: `emoji:${emoji}`,
        emoji,
        label: label.trim(),
        keywords: `${label} ${kw}`.toLowerCase().split(/[\s-]+/).filter(Boolean),
        group,
      });
    }
  }
  return out;
}

export const EMOJI_CATALOGUE: readonly EmojiEntry[] = build();

export const EMOJI_GROUPS: readonly string[] = Object.keys(RAW);
