realm: home
label: Home
need: keep-a-home
type: P
mode: buy
cadence: rare
coicop: 04, 05
edge: The place itself, what it runs on, what is in it, and what keeps it standing. Renting and buying belong here because where a person lives is the largest values decision most people ever make. The money instruments attached to a home, mortgages and home insurance, belong to Money. Food eaten in the home belongs to Food and drink.

## A place to live | coicop: 04 | type: S | cadence: once | actor: household

### Renting
- Rental listing platforms | aka: rental search, apartment finders
- Letting and rental agents
- Deposit protection and alternatives
- Renters unions and tenant advice | type: I | mode: free
- Guarantor and rent-guarantee services

### Buying and owning
- Estate agents | aka: realtors
- Online and low-fee estate agents
- Conveyancing and property lawyers
- Home surveys and inspections
- Property listing portals

### Other ways to hold a home | actor: community
- Housing co-operatives | type: O | aka: housing co-ops
- Community land trusts | type: O
- Cohousing communities | type: O
- Shared ownership schemes
- Self-build and custom build
- Land and plot buying

### Moving | cadence: rare
- Removal companies | aka: movers
- Self-storage | mode: rent
- Packing materials and boxes | type: P
- Address change and utility switching services

## Utilities | coicop: 04 | type: S | mode: subscribe | cadence: monthly | actor: household

### Electricity and gas
- Electricity suppliers | aka: electricity and green tariffs, green energy tariffs | cid: electricity-suppliers
- Gas suppliers
- Heating oil and bottled gas | aka: LPG, heating oil
- Energy switching services
- Community energy schemes | type: I | actor: community
- Prepayment and emergency energy support | type: I

### Generating and storing power | type: P | mode: buy | cadence: once
- Solar panels | hold: two real per-model registers exist, the UK's MCS Product Directory and California's CEC Solar Equipment List, but neither could be read with the tools available. MCS's search interface returns HTTP 403 to automated requests. The CEC list renders manufacturer, wattage, efficiency and PTC data through client-side JavaScript after the page loads, so a URL fetch retrieves only the empty filter form; its bulk data export exists only as a binary spreadsheet that no available tool can parse into rows. TUV Rheinland's Certipedia requires the same kind of interactive search. Building this decision honestly needs either browser automation that can drive one of those search interfaces to completion, or a spreadsheet reader for the CEC export; manufacturer datasheets alone, with no register to check them against, would not clear this lane's bar for a second, independent axis.
- Home batteries | aka: battery storage
- Heat pumps | cid: heat-pumps
- Wood stoves and biomass heating
- Small wind turbines
- Solar water heating

### Power without the grid | type: P | mode: buy | cadence: once
- Off-grid power systems | aka: standalone power, independent power | cid: off-grid-power-systems
- Direct-drive solar | aka: solar direct, daylight drive, battery-free solar | cid: direct-drive-solar
- Low-voltage and DC systems | aka: dc power, twelve volt, low voltage wiring
- Long-life battery chemistries | aka: nickel iron, lifepo4, deep cycle
- Generators and backup power
- Solar cooking and food drying | mode: make

### Building for less energy | type: P | mode: buy | cadence: once
- Passive solar design | type: S | mode: hire
- Natural and reclaimed building materials | aka: strawbale, cob, hempcrete, salvage
- Thermal mass and heat storage
- Composting and dry toilets | aka: composting toilet, dry sanitation

### Using less | type: P | mode: buy | cadence: rare
- Smart thermostats | cid: smart-thermostats
- Insulation
- Draught proofing
- Double and secondary glazing
- Energy monitors and smart meters
- Radiator controls and valves

### Water
- Water suppliers | aka: water companies | hold: A household in England, Wales or Scotland cannot choose its water supplier, because each company holds a regional monopoly, so a ranking would compare options nobody can pick between. Ofwat, the Environment Agency and the Consumer Council for Water publish performance data by company, but it belongs on a page that tells a household which company serves it and how to complain, and it would become a decision only for the few business customers who can switch retailer.
- Water filters | type: P | mode: buy | aka: water filter jugs, under-sink filters
- Water-saving fittings | type: P | mode: buy | aka: low-flow showerheads | hold: The EPA WaterSense register is the right source, but its product search runs in the browser and its full list downloads only through an endpoint that needs an API key, so a reader cannot open one page and confirm one model. This can be built when EPA publishes the list as a plain file or a stable page per model, or when a researcher can cite a dated export of the whole list.
- Rainwater harvesting | type: P | mode: buy
- Greywater systems | type: P | mode: buy

### Waste and recycling
- Waste and recycling collection
- Home recycling and sorting | type: P | mode: buy
- Bulky waste, reuse and tip services
- Home composting | type: P | mode: buy | aka: compost bins, wormeries

## Furnishing | coicop: 05

### Furniture | aka: furniture
- Sofas and seating
- Tables and desks
- Chairs and stools
- Storage furniture | aka: wardrobes, shelving, cabinets
- Beds and bed frames
- Children's furniture
- Garden and outdoor furniture | aka: garden furniture, patio furniture
- Flat-pack and self-assembly furniture

### Beds and bedding
- Mattresses | cid: mattresses
- Bedding and linens | aka: sheets, duvet covers
- Pillows and duvets | aka: quilts, comforters
- Mattress toppers and protectors

### Soft furnishings and floors
- Curtains and blinds
- Rugs and carpets
- Flooring | aka: wood flooring, vinyl, laminate
- Cushions, throws and covers
- Towels and bath linen

### Lighting | aka: lighting
- Light bulbs | aka: LED bulbs
- Lamps and shades
- Ceiling and wall fittings
- Outdoor and security lighting

### Kitchenware and tableware
- Cookware and pans | aka: cookware, pots and pans
- Knives and kitchen tools
- Bakeware
- Tableware and glassware | aka: plates, mugs, cutlery
- Food storage containers | aka: food storage, lunch boxes
- Reusable bottles and cups
- Kitchen textiles | aka: tea towels, oven gloves

### Decorating the home
- Paint and wallpaper
- Wall art and prints
- Houseplants and planters
- Candles and home fragrance
- Mirrors and frames

## Appliances | coicop: 05 | cadence: rare

### Large appliances | aka: major appliances, white goods
- Fridges and freezers
- Washing machines | cid: washing-machines
- Tumble dryers
- Dishwashers
- Ovens and hobs | aka: cookers, stoves, ranges
- Extractor hoods

### Small kitchen appliances
- Kettles
- Toasters
- Microwaves
- Coffee machines
- Blenders and food processors
- Air fryers
- Slow cookers and pressure cookers
- Water boilers and filters at the tap

### Floor, air and climate
- Vacuum cleaners
- Robot vacuums
- Air purifiers
- Dehumidifiers and humidifiers
- Fans and portable cooling
- Portable heaters
- Air conditioning

### Personal and household electricals
- Irons and steamers
- Sewing machines
- Hair dryers and stylers | need: care | aka: hair tools

## Cleaning and upkeep | coicop: 05 | cadence: monthly

### Cleaning supplies | cadence: monthly
- Cleaning products | cid: cleaning-products | aka: surface cleaner, multipurpose cleaner
- Dish soap | cid: dish-soap | aka: washing up liquid
- Dishwasher tablets and salt
- Laundry | cid: laundry | aka: laundry detergent, washing powder
- Fabric conditioner and stain removers
- Paper goods | cid: paper-goods | aka: toilet paper, kitchen roll, tissues
- Cloths, sponges and brushes
- Bin bags and liners
- Air fresheners and odour control
- Drain and toilet cleaners

### Repair and maintenance
- Tools and DIY | aka: tools, hand tools, power tools
- Paint and decorating supplies
- Sealants, adhesives and fillers
- Fixings and hardware | aka: screws, nails
- Appliance repair | type: S
- Plumbers and electricians | type: S
- Builders and general trades | type: S
- Handyperson services | type: S
- Repair cafes and tool libraries | type: I | mode: borrow | actor: community

### Pests and damp
- Pest control products
- Pest control services | type: S
- Damp, mould and condensation treatment

### Home safety and security
- Smoke and carbon monoxide alarms
- Fire extinguishers and blankets
- Locks and door security
- Home security cameras | aka: doorbell cameras
- Home alarm systems | type: S | mode: subscribe

## Garden and outdoors | coicop: 05

### Growing
- Garden plants and seeds | aka: plants and seeds, bedding plants
- Compost and soil | aka: growing media
- Peat-free growing media
- Fertiliser and plant food
- Pots, planters and propagation
- Garden tools

### Garden care
- Lawn care and seed
- Garden weed and pest control
- Water butts and irrigation
- Hedge trimmers and mowers | aka: lawnmowers

### Outdoor structures
- Sheds and outbuildings
- Fencing and gates
- Decking and paving
- Greenhouses and cold frames

### Wildlife and habitat
- Bird food and feeders
- Wildlife habitat and ponds
- Native planting and meadows

## The connected home | coicop: 05 | cadence: rare

### Smart home devices | aka: smart home
- Smart speakers | aka: voice assistants
- Smart plugs and switches
- Smart lighting
- Smart locks
- Video doorbells
- Home hubs and controllers
- Robot lawn mowers and outdoor smart devices
