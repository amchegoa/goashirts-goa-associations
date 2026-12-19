import type { Puzzle } from './types'

export const PUZZLES: Puzzle[] = [
  {
    id: 1,
    name: 'Welcome to Goa',
    categories: [
      { title: 'North Shore', difficulty: 1, words: ['MORJIM', 'ASHWEM', 'MANDREM', 'ARAMBOL'] },
      { title: 'Goan Plate', difficulty: 2, words: ['FISH THALI', 'SOLKADI', 'KHATKHATE', 'POEE'] },
      { title: 'Festival Lights', difficulty: 3, words: ['SHIGMO', 'NARKASUR', 'CHAVATH', 'SAO JOAO'] },
      { title: 'Everyday Vibes', difficulty: 4, words: ['SUSEGAD', 'SCOOTER', 'PAACH MINTAN', 'SHACK'] },
    ],
  },
  {
    id: 2,
    name: 'Goan Kitchen',
    categories: [
      { title: 'Home Curries', difficulty: 1, words: ['HOOMAN', 'AMBADE', 'TONAK', 'CALDINE'] },
      { title: 'Festival Sweets', difficulty: 2, words: ['MODAK', 'SHEERA', 'PATOLEO', 'DOCE'] },
      { title: 'Morning Plate', difficulty: 3, words: ['POHA', 'SANNA', 'UPMA', 'CHAI'] },
      { title: 'Thali Sides', difficulty: 4, words: ['KISMUR', 'PAPAD', 'PICKLE', 'SOLKADI'] },
    ],
  },
  {
    id: 3,
    name: 'Sacred Map',
    categories: [
      { title: 'Ponda Temples', difficulty: 1, words: ['MANGESHI', 'SHANTADURGA', 'RAMNATHI', 'NAGESHI'] },
      { title: 'Old Goa Churches', difficulty: 2, words: ['BOM JESUS', 'SE CATHEDRAL', 'ST CAJETAN', 'MILAGRES'] },
      { title: 'Temple Belt Towns', difficulty: 3, words: ['PONDA', 'PRIOL', 'BANDORA', 'KAVLEM'] },
      { title: 'Offerings', difficulty: 4, words: ['FLOWERS', 'COCONUT', 'AARTI', 'PRASAD'] },
    ],
  },
  {
    id: 4,
    name: 'Beach Compass',
    categories: [
      { title: 'Quiet Coves', difficulty: 1, words: ['PALOLEM', 'AGONDA', 'PATNEM', 'BUTTERFLY'] },
      { title: 'Party Belt', difficulty: 2, words: ['ANJUNA', 'VAGATOR', 'BAGA', 'CALANGUTE'] },
      { title: 'South Classics', difficulty: 3, words: ['COLVA', 'BENAULIM', 'VARCA', 'CAVELOSSIM'] },
      { title: 'North Hideaways', difficulty: 4, words: ['QUERIM', 'MANDREM', 'ASHWEM', 'MORJIM'] },
    ],
  },
  {
    id: 5,
    name: 'Paach Mintan',
    categories: [
      { title: 'Oi Listen', difficulty: 1, words: ['RE', 'MARE', 'BABA', 'AGO'] },
      { title: 'Amche Feels', difficulty: 2, words: ['MOG', 'AMCHE', 'PATRAO', 'GOENKAR'] },
      { title: 'Later Or Now', difficulty: 3, words: ['MAGIR', 'AATA', 'NAKA', 'HALU'] },
      { title: 'Bless And Go', difficulty: 4, words: ['DEV BAREM KORUM', 'YEO', 'VOCH', 'NAMASKAR'] },
    ],
  },
  {
    id: 6,
    name: 'Festival Year',
    categories: [
      { title: 'Goan Festivals', difficulty: 1, words: ['SHIGMO', 'CHAVATH', 'NARKASUR', 'ZATRA'] },
      { title: 'Festive Season', difficulty: 2, words: ['SAO JOAO', 'CARNAVAL', 'BONDERAM', 'CHRISTMAS'] },
      { title: 'Chavath Prep', difficulty: 3, words: ['MODAK', 'AARTI', 'IDOL', 'GARLAND'] },
      { title: 'Street Parade', difficulty: 4, words: ['FLOAT', 'DRUM', 'FLAG', 'COLOUR'] },
    ],
  },
  {
    id: 7,
    name: 'Towns Of Goa',
    categories: [
      { title: 'Big Towns', difficulty: 1, words: ['PANJIM', 'MARGAO', 'VASCO', 'MAPUSA'] },
      { title: 'Hinterland Towns', difficulty: 2, words: ['PONDA', 'BICHOLIM', 'SANGUEM', 'QUEPEM'] },
      { title: 'Market Calendar', difficulty: 3, words: ['FRIDAY', 'SATURDAY', 'WEDNESDAY', 'NIGHT'] },
      { title: 'Panjim Bits', difficulty: 4, words: ['FONTAINHAS', 'MIRAMAR', 'CAMPAL', 'ALTINO'] },
    ],
  },
  {
    id: 8,
    name: 'Two Wheels',
    categories: [
      { title: 'Rental Counter', difficulty: 1, words: ['ACTIVA', 'HELMET', 'RENTAL', 'KEYS'] },
      { title: 'Goa Roads', difficulty: 2, words: ['POTHOLE', 'HORN', 'DUST', 'PETROL'] },
      { title: 'Pit Stops', difficulty: 3, words: ['TAPRI', 'PUMP', 'SODA', 'SHADE'] },
      { title: 'Rider Mood', difficulty: 4, words: ['ARAM', 'NAKA', 'MAGIR', 'HALU'] },
    ],
  },
  {
    id: 9,
    name: 'Sweet Goa',
    categories: [
      { title: 'Christmas Tray', difficulty: 1, words: ['BEBINKA', 'DODOL', 'SERRADURA', 'BAATH'] },
      { title: 'Festive Sweets', difficulty: 2, words: ['NEVRI', 'SHEERA', 'PATOLEO', 'MODAK'] },
      { title: 'Sweet Pantry', difficulty: 3, words: ['JAGGERY', 'CASHEW', 'GHEE', 'COCONUT'] },
      { title: 'Christmas Kuswar', difficulty: 4, words: ['KULKUL', 'BOLINHAS', 'DOCE', 'PERAD'] },
    ],
  },
  {
    id: 10,
    name: 'Cafe Uniform',
    categories: [
      { title: 'Goashirts Words', difficulty: 1, words: ['GOASHIRTS', 'SUSEGAD', 'PATRAO', 'PAACH MINTAN'] },
      { title: 'Tee Things', difficulty: 2, words: ['COTTON', 'LINEN', 'PRINT', 'INK'] },
      { title: 'Who It Is For', difficulty: 3, words: ['CAFE', 'TEAM', 'EVENT', 'CREW'] },
      { title: 'Where You Wear It', difficulty: 4, words: ['SHACK', 'MARKET', 'FEST', 'BEACH'] },
    ],
  },
  {
    id: 11,
    name: 'Thali Day',
    categories: [
      { title: 'Fish Plate', difficulty: 1, words: ['FISH THALI', 'RED RICE', 'RAVA FRY', 'LIMBU'] },
      { title: 'Veg Plate', difficulty: 2, words: ['KHATKHATE', 'TONAK', 'AMBADE', 'PAPAD'] },
      { title: 'Catch Names', difficulty: 3, words: ['POMFRET', 'MACKEREL', 'PRAWNS', 'SARDINE'] },
      { title: 'Sour Notes', difficulty: 4, words: ['KOKUM', 'AMSOL', 'TAMARIND', 'VINAGRE'] },
    ],
  },
  {
    id: 12,
    name: 'Two Heritage Trails',
    categories: [
      { title: 'Latin Quarter', difficulty: 1, words: ['FONTAINHAS', 'AZULEJO', 'BALCAO', 'OCHRE'] },
      { title: 'Temple Visit', difficulty: 2, words: ['MANGESHI', 'SHANTADURGA', 'PRASAD', 'DEEPSTAMB'] },
      { title: 'Old Goa Walk', difficulty: 3, words: ['BOM JESUS', 'SE CATHEDRAL', 'RUINS', 'VELHA GOA'] },
      { title: 'Portuguese Echoes', difficulty: 4, words: ['VARANDA', 'IGREJA', 'PRACA', 'SOBRADO'] },
    ],
  },
  {
    id: 13,
    name: 'Green Season',
    categories: [
      { title: 'Dudhsagar Run', difficulty: 1, words: ['DUDHSAGAR', 'JEEP', 'WATERFALL', 'MIST'] },
      { title: 'Rains Arrive', difficulty: 2, words: ['PAUS', 'MONSOON', 'CLOUD', 'THUNDER'] },
      { title: 'Sao Joao Gear', difficulty: 3, words: ['WELL', 'CROWN', 'LEAP', 'JUNE'] },
      { title: 'Wet Roads', difficulty: 4, words: ['SCOOTER', 'POTHOLE', 'PONCHO', 'MUD'] },
    ],
  },
  {
    id: 14,
    name: 'South Of Zuari',
    categories: [
      { title: 'Salcete Beaches', difficulty: 1, words: ['COLVA', 'BENAULIM', 'VARCA', 'BETALBATIM'] },
      { title: 'Canacona Shore', difficulty: 2, words: ['PALOLEM', 'AGONDA', 'PATNEM', 'POINGUINIM'] },
      { title: 'South Towns', difficulty: 3, words: ['MARGAO', 'CHANDOR', 'QUEPEM', 'CANACONA'] },
      { title: 'Zuari Crossings', difficulty: 4, words: ['ZUARI', 'FERRY', 'BORIM', 'AGASSAIM'] },
    ],
  },
  {
    id: 15,
    name: 'Hinterland Wild',
    categories: [
      { title: 'Ghats And Falls', difficulty: 1, words: ['DUDHSAGAR', 'CHORLA', 'NETRAVALI', 'COTIGAO'] },
      { title: 'Sanctuaries', difficulty: 2, words: ['SALIM ALI', 'BONDLA', 'MADEI', 'BHAGWAN MAHAVIR'] },
      { title: 'Spice Belt', difficulty: 3, words: ['SPICE FARM', 'PONDA', 'PEPPER', 'NUTMEG'] },
      { title: 'Plantation Towns', difficulty: 4, words: ['SANGUEM', 'CURCHOREM', 'COLLEM', 'QUEPEM'] },
    ],
  },
  {
    id: 16,
    name: 'Shack Counter',
    categories: [
      { title: 'Pav Bites', difficulty: 1, words: ['CHORIS PAV', 'BHAJI PAV', 'CUTLET', 'KEEMA'] },
      { title: 'Goan Breads', difficulty: 2, words: ['POEE', 'POLI', 'SANNA', 'KAKAN'] },
      { title: 'Egg Plates', difficulty: 3, words: ['ROSS OMELETTE', 'BHURJI', 'HALF FRY', 'EGG CURRY'] },
      { title: 'Shack Sides', difficulty: 4, words: ['PAPAD', 'SALAD', 'LIMBU', 'PICKLE'] },
    ],
  },
  {
    id: 17,
    name: 'Islands And Birds',
    categories: [
      { title: 'Mandovi Isles', difficulty: 1, words: ['DIVAR', 'CHORAO', 'VANXIM', 'CUMBARJUA'] },
      { title: 'Salim Ali Watch', difficulty: 2, words: ['SALIM ALI', 'HERON', 'KINGFISHER', 'MANGROVE'] },
      { title: 'Island Crossings', difficulty: 3, words: ['FERRY', 'JETTY', 'BOAT', 'CYCLE'] },
      { title: 'River Life', difficulty: 4, words: ['MANDOVI', 'TIDE', 'SUNSET', 'BONDERAM'] },
    ],
  },
  {
    id: 18,
    name: 'Friday Market',
    categories: [
      { title: 'Mapusa Haul', difficulty: 1, words: ['MAPUSA MARKET', 'SPICE', 'CHORIZO', 'JAGGERY'] },
      { title: 'Anjuna Finds', difficulty: 2, words: ['ANJUNA FLEA', 'BEADS', 'INCENSE', 'SARONG'] },
      { title: 'Saturday Night', difficulty: 3, words: ['ARPORA', 'LANTERN', 'BARGAIN', 'STALL'] },
      { title: 'Carry Home', difficulty: 4, words: ['FENI', 'TEE', 'MAGNET', 'CASHEW'] },
    ],
  },
  {
    id: 19,
    name: 'Sacred Goa',
    categories: [
      { title: 'Whitewashed Churches', difficulty: 1, words: ['BOM JESUS', 'MILAGRES', 'MAE DE DEUS', 'REIS MAGOS'] },
      { title: 'Temple Courtyard', difficulty: 2, words: ['MANGESHI', 'RAMNATHI', 'NAGESHI', 'KAVLEM'] },
      { title: 'Zatra Day', difficulty: 3, words: ['ZATRA', 'BAND', 'FLAG', 'PROCESSION'] },
      { title: 'Shared Offerings', difficulty: 4, words: ['FLOWERS', 'CANDLE', 'AARTI', 'COCONUT'] },
    ],
  },
  {
    id: 20,
    name: 'Susegad Sunday',
    categories: [
      { title: 'Slow Morning', difficulty: 1, words: ['POHA', 'POEE', 'KAAPI', 'BALCAO'] },
      { title: 'Long Lunch', difficulty: 2, words: ['FISH THALI', 'KHATKHATE', 'URRAK', 'RICE'] },
      { title: 'Siesta', difficulty: 3, words: ['AARAM', 'HAMMOCK', 'FAN', 'CURTAIN'] },
      { title: 'Goan Excuses', difficulty: 4, words: ['PAACH MINTAN', 'MAGIR', 'NAKA', 'PATRAO'] },
    ],
  },
  {
    id: 21,
    name: 'Coast To Coast',
    categories: [
      { title: 'Pernem Coast', difficulty: 1, words: ['ARAMBOL', 'QUERIM', 'MANDREM', 'MORJIM'] },
      { title: 'Bardez Coast', difficulty: 2, words: ['CANDOLIM', 'CALANGUTE', 'BAGA', 'SINQUERIM'] },
      { title: 'Salcete Coast', difficulty: 3, words: ['COLVA', 'BENAULIM', 'VARCA', 'MOBOR'] },
      { title: 'Canacona Coast', difficulty: 4, words: ['PALOLEM', 'AGONDA', 'GALGIBAGA', 'POINGUINIM'] },
    ],
  },
  {
    id: 22,
    name: 'All Of Goa Plate',
    categories: [
      { title: 'Tavern Classics', difficulty: 1, words: ['VINDALOO', 'SORPOTEL', 'CHORIZO', 'BALCHAO'] },
      { title: 'Kitchen Classics', difficulty: 2, words: ['KHATKHATE', 'HOOMAN', 'AMBADE', 'CALDINE'] },
      { title: 'Kokum Line', difficulty: 3, words: ['SOLKADI', 'KOKUM', 'AMSOL', 'AMBOTIK'] },
      { title: 'Coconut Dishes', difficulty: 4, words: ['XACUTI', 'BEBINKA', 'DODOL', 'KISMUR'] },
    ],
  },
  {
    id: 23,
    name: 'Mando Night',
    categories: [
      { title: 'Song And Dance', difficulty: 1, words: ['MANDO', 'DULPOD', 'DEKHNI', 'FUGDI'] },
      { title: 'Instruments', difficulty: 2, words: ['GHUMAT', 'GUITAR', 'VIOLIN', 'DRUM'] },
      { title: 'Shigmo Street', difficulty: 3, words: ['SHIGMO', 'FLOAT', 'COLOUR', 'ROMTAMEL'] },
      { title: 'Village Evening', difficulty: 4, words: ['TIATR', 'KANTAR', 'TEMPLE', 'MAAND'] },
    ],
  },
  {
    id: 24,
    name: 'Lighthouse Run',
    categories: [
      { title: 'Viewpoints', difficulty: 1, words: ['CHAPORA', 'AGUADA', 'DONA PAULA', 'CABO DE RAMA'] },
      { title: 'Port Side', difficulty: 2, words: ['MORMUGAO', 'VASCO', 'ZUARI', 'HARBOUR'] },
      { title: 'Headlands', difficulty: 3, words: ['SINQUERIM', 'VAGATOR', 'BOGMALO', 'MOBOR'] },
      { title: 'What You See', difficulty: 4, words: ['ARABIAN SEA', 'LIGHTHOUSE', 'BASTION', 'CLIFF'] },
    ],
  },
  {
    id: 25,
    name: 'Breakfast Patrao',
    categories: [
      { title: 'Goan Breakfast', difficulty: 1, words: ['UNDE', 'POHA', 'SANNA', 'KAKON'] },
      { title: 'Cafe Orders', difficulty: 2, words: ['CHAI', 'KAAPI', 'TOAST', 'LASSI'] },
      { title: 'Ross Plate', difficulty: 3, words: ['ROSS OMELETTE', 'ONION', 'CHILLI', 'BUTTER'] },
      { title: 'Poder Round', difficulty: 4, words: ['PODER', 'BASKET', 'CYCLE', 'HORN'] },
    ],
  },
  {
    id: 26,
    name: 'Casino And Cruise',
    categories: [
      { title: 'Mandovi Nights', difficulty: 1, words: ['CASINO', 'CRUISE', 'MANDOVI', 'PANJIM'] },
      { title: 'Onboard', difficulty: 2, words: ['DANCE', 'LIGHTS', 'BUFFET', 'DECK'] },
      { title: 'River Banks', difficulty: 3, words: ['CAMPAL', 'RIBANDAR', 'DIVAR', 'CHORAO'] },
      { title: 'After The Boat', difficulty: 4, words: ['FONTAINHAS', 'LASSI', 'MIRAMAR', 'SCOOTER'] },
    ],
  },
  {
    id: 27,
    name: 'Rice And Kokum',
    categories: [
      { title: 'Goan Rice', difficulty: 1, words: ['UKDDEM', 'RED RICE', 'XIT', 'PEZ'] },
      { title: 'Koddi Bowl', difficulty: 2, words: ['HOOMAN', 'CALDINE', 'KODI', 'AMBAT'] },
      { title: 'Morning Staples', difficulty: 3, words: ['POHA', 'POLI', 'BHAJI', 'UPMA'] },
      { title: 'Khazan Fields', difficulty: 4, words: ['PADDY', 'MONSOON', 'KHAZAN', 'BUND'] },
    ],
  },
  {
    id: 28,
    name: 'Flea And Fashion',
    categories: [
      { title: 'Flea Finds', difficulty: 1, words: ['ANJUNA FLEA', 'BEADS', 'SARONG', 'INCENSE'] },
      { title: 'Goashirts Makes', difficulty: 2, words: ['TEE', 'PRINT', 'CUSTOM', 'COTTON'] },
      { title: 'Beach Wear', difficulty: 3, words: ['KAFTAN', 'SHORTS', 'HAT', 'SLIPPERS'] },
      { title: 'Market Week', difficulty: 4, words: ['WEDNESDAY', 'SATURDAY', 'FRIDAY', 'NIGHT'] },
    ],
  },
  {
    id: 29,
    name: 'Last Ferry',
    categories: [
      { title: 'Missed It', difficulty: 1, words: ['FERRY', 'JETTY', 'LAST', 'TIDE'] },
      { title: 'Wait It Out', difficulty: 2, words: ['SODA', 'PAACH MINTAN', 'MAGIR', 'SUSEGAD'] },
      { title: 'Island Bound', difficulty: 3, words: ['DIVAR', 'CHORAO', 'VANXIM', 'CUMBARJUA'] },
      { title: 'Other Crossings', difficulty: 4, words: ['ZUARI', 'CORTALIM', 'BORIM', 'AGASSAIM'] },
    ],
  },
  {
    id: 30,
    name: 'Proper Goan',
    categories: [
      { title: 'Say It Like Here', difficulty: 1, words: ['SUSEGAD', 'PATRAO', 'AMCHE', 'MOG'] },
      { title: 'Taste Of Goa', difficulty: 2, words: ['FISH THALI', 'TONAK', 'FENI', 'BEBINKA'] },
      { title: 'Goa Forever', difficulty: 3, words: ['AGONDA', 'MANGESHI', 'DUDHSAGAR', 'PANJIM'] },
      { title: 'Goashirts Set', difficulty: 4, words: ['GOASHIRTS', 'NAKA', 'TEE', 'CUSTOM'] },
    ],
  },
  {
    id: 31,
    name: 'Chavath Night',
    categories: [
      { title: 'Chavath Home', difficulty: 1, words: ['CHAVATH', 'MODAK', 'IDOL', 'AARTI'] },
      { title: 'Kitchen Prep', difficulty: 2, words: ['SHEERA', 'NEVRI', 'PATOLEO', 'JAGGERY'] },
      { title: 'Visit Round', difficulty: 3, words: ['FLOWERS', 'GARLAND', 'PRASAD', 'DEEPSTAMB'] },
      { title: 'Neighbourhood', difficulty: 4, words: ['PONDA', 'MAPUSA', 'PANJIM', 'MARGAO'] },
    ],
  },
  {
    id: 32,
    name: 'Narkasur Dawn',
    categories: [
      { title: 'Narkasur Night', difficulty: 1, words: ['NARKASUR', 'EFFIGY', 'CRACKERS', 'DAWN'] },
      { title: 'Diwali Table', difficulty: 2, words: ['SHEERA', 'CHIVDA', 'LADDOO', 'KARANJI'] },
      { title: 'Street Crowd', difficulty: 3, words: ['DRUM', 'LIGHTS', 'PARADE', 'CHEER'] },
      { title: 'Morning After', difficulty: 4, words: ['KAAPI', 'UPMA', 'SLEEP', 'REST'] },
    ],
  },
  {
    id: 33,
    name: 'Village Walk',
    categories: [
      { title: 'Bardez Villages', difficulty: 1, words: ['ASSAGAO', 'SIOLIM', 'ALDONA', 'SALIGAO'] },
      { title: 'Village Square', difficulty: 2, words: ['CHURCH', 'CROSS', 'WELL', 'MAAND'] },
      { title: 'Paddy Edge', difficulty: 3, words: ['PADDY', 'BUND', 'HERON', 'KHAZAN'] },
      { title: 'Evening Stop', difficulty: 4, words: ['TAPRI', 'TONIC', 'URRAK', 'BALCAO'] },
    ],
  },
  {
    id: 34,
    name: 'Cashew And Spice',
    categories: [
      { title: 'Cashew Line', difficulty: 1, words: ['KAJU', 'FENI', 'URRAK', 'CASHEW APPLE'] },
      { title: 'Spice Farm Walk', difficulty: 2, words: ['PEPPER', 'NUTMEG', 'CARDAMOM', 'CINNAMON'] },
      { title: 'Plantation Stops', difficulty: 3, words: ['SPICE FARM', 'BICHOLIM', 'SAVOI', 'CURCHOREM'] },
      { title: 'Coolers', difficulty: 4, words: ['KOKUM', 'NIMBU', 'ICE', 'SOLKADI'] },
    ],
  },
  {
    id: 35,
    name: 'Goashirts Drop',
    categories: [
      { title: 'Drop Words', difficulty: 1, words: ['GOASHIRTS', 'MOG', 'BABA', 'AMCHE'] },
      { title: 'Print Room', difficulty: 2, words: ['INK', 'SCREEN', 'PRESS', 'FABRIC'] },
      { title: 'Cafe Crew', difficulty: 3, words: ['CAFE', 'TEAM', 'EVENT', 'STAFF'] },
      { title: 'Wear Spots', difficulty: 4, words: ['SHACK', 'BEACH', 'MARKET', 'FERRY'] },
    ],
  },
  {
    id: 36,
    name: 'Grand Finale',
    categories: [
      { title: 'Coast Icons', difficulty: 1, words: ['PALOLEM', 'ANJUNA', 'AGUADA', 'CHAPORA'] },
      { title: 'Table Icons', difficulty: 2, words: ['SORPOTEL', 'XACUTI', 'BEBINKA', 'FENI'] },
      { title: 'Sacred Icons', difficulty: 3, words: ['SHANTADURGA', 'BOM JESUS', 'SHIGMO', 'CHAVATH'] },
      { title: 'Wild Icons', difficulty: 4, words: ['DUDHSAGAR', 'CHORAO', 'COTIGAO', 'SALIM ALI'] },
    ],
  },
]

export function getPuzzleById(id: number): Puzzle {
  const puzzle = PUZZLES.find((item) => item.id === id)
  if (!puzzle) {
    throw new Error(`Unknown puzzle id: ${id}`)
  }
  return puzzle
}

export function getPuzzleByIndex(index: number): Puzzle {
  const wrapped = ((index % PUZZLES.length) + PUZZLES.length) % PUZZLES.length
  return PUZZLES[wrapped]
}
