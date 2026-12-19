import type { Puzzle } from './types'

export const PUZZLES: Puzzle[] = [
  {
    id: 1,
    name: 'Welcome to Goa',
    categories: [
      { title: 'Goa Beaches', difficulty: 1, words: ['PALOLEM', 'ANJUNA', 'CALANGUTE', 'MORJIM'] },
      { title: 'Goan Food', difficulty: 2, words: ['FISH THALI', 'SOLKADI', 'KHATKHATE', 'BHAJI PAV'] },
      { title: 'Festivals', difficulty: 3, words: ['SHIGMO', 'NARKASUR', 'SAO JOAO', 'CARNAVAL'] },
      { title: 'Everyday Goa', difficulty: 4, words: ['SUSEGAD', 'SCOOTER', 'PAACH MINTAN', 'SHACK'] },
    ],
  },
  {
    id: 2,
    name: 'Saraswat Kitchen',
    categories: [
      { title: 'Home Curries', difficulty: 1, words: ['KHATKHATE', 'HOOMAN', 'AMBADE', 'SOLKADI'] },
      { title: 'Festival Sweets', difficulty: 2, words: ['MODAK', 'NEVRI', 'SHEERA', 'PATOLEO'] },
      { title: 'Morning Plate', difficulty: 3, words: ['POHA', 'POEE', 'BHAJI PAV', 'CHAI'] },
      { title: 'Thali Sides', difficulty: 4, words: ['FISH THALI', 'PAPAD', 'LIMBU', 'RED RICE'] },
    ],
  },
  {
    id: 3,
    name: 'Sacred Map',
    categories: [
      { title: 'Ponda Temples', difficulty: 1, words: ['MANGESHI', 'SHANTADURGA', 'RAMNATHI', 'NAGESHI'] },
      { title: 'Old Goa Churches', difficulty: 2, words: ['BOM JESUS', 'SE CATHEDRAL', 'REIS MAGOS', 'MAE DE DEUS'] },
      { title: 'Temple Belt Towns', difficulty: 3, words: ['PONDA', 'PRIOL', 'BANDORA', 'KAVLEM'] },
      { title: 'Offerings', difficulty: 4, words: ['FLOWERS', 'COCONUT', 'AARTI', 'PRASAD'] },
    ],
  },
  {
    id: 4,
    name: 'Beach Compass',
    categories: [
      { title: 'Quiet Far North', difficulty: 1, words: ['MORJIM', 'ASHWEM', 'MANDREM', 'ARAMBOL'] },
      { title: 'Party Belt', difficulty: 2, words: ['ANJUNA', 'VAGATOR', 'BAGA', 'CALANGUTE'] },
      { title: 'South Postcard', difficulty: 3, words: ['PALOLEM', 'AGONDA', 'PATNEM', 'BUTTERFLY'] },
      { title: 'South Classics', difficulty: 4, words: ['COLVA', 'BENAULIM', 'VARCA', 'CAVELOSSIM'] },
    ],
  },
  {
    id: 5,
    name: 'Paach Mintan',
    categories: [
      { title: 'Oi, Listen', difficulty: 1, words: ['RE', 'MARE', 'BABA', 'AGO'] },
      { title: 'Amche Feels', difficulty: 2, words: ['SUSEGAD', 'MOG', 'AMCHE', 'PATRAO'] },
      { title: 'Island Time', difficulty: 3, words: ['PAACH MINTAN', 'MAGIR', 'AATA', 'NAKA'] },
      { title: 'Bless & Go', difficulty: 4, words: ['DEV BAREM KORUM', 'YEO', 'VOCH', 'NAMASKAR'] },
    ],
  },
  {
    id: 6,
    name: 'Festival Year',
    categories: [
      { title: 'Hindu Calendar', difficulty: 1, words: ['SHIGMO', 'CHAVATH', 'NARKASUR', 'ZATRA'] },
      { title: 'Shared Merriment', difficulty: 2, words: ['SAO JOAO', 'CARNAVAL', 'BONDERAM', 'CHRISTMAS'] },
      { title: 'Chavath Home', difficulty: 3, words: ['MODAK', 'FLOWERS', 'AARTI', 'IDOL'] },
      { title: 'Street Fest', difficulty: 4, words: ['FLOAT', 'DRUM', 'FLAG', 'COLOUR'] },
    ],
  },
  {
    id: 7,
    name: 'Towns & Markets',
    categories: [
      { title: 'Big Towns', difficulty: 1, words: ['PANJIM', 'MARGAO', 'VASCO', 'MAPUSA'] },
      { title: 'Hinterland Towns', difficulty: 2, words: ['PONDA', 'BICHOLIM', 'CANACONA', 'QUEPEM'] },
      { title: 'Market Days', difficulty: 3, words: ['FRIDAY', 'SATURDAY', 'WEDNESDAY', 'NIGHT'] },
      { title: 'Panjim Bits', difficulty: 4, words: ['FONTAINHAS', 'MIRAMAR', 'CAMPAL', 'FERRY'] },
    ],
  },
  {
    id: 8,
    name: 'Two Wheels',
    categories: [
      { title: 'Rental Counter', difficulty: 1, words: ['SCOOTER', 'ACTIVA', 'HELMET', 'RENTAL'] },
      { title: 'Goa Roads', difficulty: 2, words: ['POTHOLE', 'HORN', 'DUST', 'PETROL'] },
      { title: 'Pit Stops', difficulty: 3, words: ['SHACK', 'CHAI', 'TAPRI', 'PUMP'] },
      { title: 'Rider Mood', difficulty: 4, words: ['SUSEGAD', 'PAACH MINTAN', 'NAKA', 'MAGIR'] },
    ],
  },
  {
    id: 9,
    name: 'Sweet Goa',
    categories: [
      { title: 'Christmas Tray', difficulty: 1, words: ['BEBINKA', 'DODOL', 'SERRADURA', 'BAATH'] },
      { title: 'Hindu Sweets', difficulty: 2, words: ['MODAK', 'SHEERA', 'PATOLEO', 'NEVRI'] },
      { title: 'Sweet Pantry', difficulty: 3, words: ['COCONUT', 'JAGGERY', 'CASHEW', 'GHEE'] },
      { title: 'Bakery Case', difficulty: 4, words: ['POEE', 'PAV', 'POLI', 'SANNA'] },
    ],
  },
  {
    id: 10,
    name: 'Cafe Uniform',
    categories: [
      { title: 'goashirts Words', difficulty: 1, words: ['GOASHIRTS', 'SUSEGAD', 'PATRAO', 'PAACH MINTAN'] },
      { title: 'Tee Things', difficulty: 2, words: ['COTTON', 'LINEN', 'PRINT', 'INK'] },
      { title: 'Who It Is For', difficulty: 3, words: ['CAFE', 'TEAM', 'EVENT', 'CREW'] },
      { title: 'Where You Wear It', difficulty: 4, words: ['SHACK', 'MARKET', 'FEST', 'BEACH'] },
    ],
  },
  {
    id: 11,
    name: 'Thali Day',
    categories: [
      { title: 'Fish Thali', difficulty: 1, words: ['FISH THALI', 'FISH CURRY', 'RED RICE', 'SOLKADI'] },
      { title: 'Veg Thali', difficulty: 2, words: ['KHATKHATE', 'HOOMAN', 'AMBADE', 'PAPAD'] },
      { title: 'Catch of the Day', difficulty: 3, words: ['KINGFISH', 'POMFRET', 'MACKEREL', 'PRAWNS'] },
      { title: 'Sour Notes', difficulty: 4, words: ['KOKUM', 'LIMBU', 'AMSOL', 'TAMARIND'] },
    ],
  },
  {
    id: 12,
    name: 'Two Heritage Trails',
    categories: [
      { title: 'Latin Quarter', difficulty: 1, words: ['FONTAINHAS', 'AZULEJO', 'BALCAO', 'OCHRE'] },
      { title: 'Temple Visit', difficulty: 2, words: ['MANGESHI', 'SHANTADURGA', 'AARTI', 'PRASAD'] },
      { title: 'Old Goa', difficulty: 3, words: ['BOM JESUS', 'SE CATHEDRAL', 'RUINS', 'VELHA GOA'] },
      { title: 'Portuguese Echoes', difficulty: 4, words: ['VARANDA', 'IGREJA', 'PRACA', 'SOBRADO'] },
    ],
  },
  {
    id: 13,
    name: 'Green Season',
    categories: [
      { title: 'Dudhsagar Run', difficulty: 1, words: ['DUDHSAGAR', 'JEEP', 'WATERFALL', 'MIST'] },
      { title: 'Rains Arrive', difficulty: 2, words: ['PAUS', 'MONSOON', 'CLOUD', 'THUNDER'] },
      { title: 'Sao Joao', difficulty: 3, words: ['WELL', 'CROWN', 'LEAP', 'JUNE'] },
      { title: 'Wet Roads', difficulty: 4, words: ['SCOOTER', 'POTHOLE', 'PONCHO', 'MUD'] },
    ],
  },
  {
    id: 14,
    name: 'South of Zuari',
    categories: [
      { title: 'Salcete Beaches', difficulty: 1, words: ['COLVA', 'BENAULIM', 'VARCA', 'BETALBATIM'] },
      { title: 'Canacona Shore', difficulty: 2, words: ['PALOLEM', 'AGONDA', 'PATNEM', 'POINGUINIM'] },
      { title: 'South Towns', difficulty: 3, words: ['MARGAO', 'CHANDOR', 'QUEPEM', 'CANACONA'] },
      { title: 'Zuari Crossings', difficulty: 4, words: ['ZUARI', 'FERRY', 'PONDA', 'BORIM'] },
    ],
  },
  {
    id: 15,
    name: 'Hinterland Wild',
    categories: [
      { title: 'Ghats & Falls', difficulty: 1, words: ['DUDHSAGAR', 'CHORLA', 'NETRAVALI', 'COTIGAO'] },
      { title: 'Sanctuaries', difficulty: 2, words: ['SALIM ALI', 'BONDLA', 'MADEI', 'BHAGWAN MAHAVIR'] },
      { title: 'Spice Belt', difficulty: 3, words: ['SPICE FARM', 'PONDA', 'PEPPER', 'NUTMEG'] },
      { title: 'Plantation Towns', difficulty: 4, words: ['QUEPEM', 'SANGUEM', 'CURCHOREM', 'COLLEM'] },
    ],
  },
  {
    id: 16,
    name: 'Shack Menu',
    categories: [
      { title: 'Pav Specials', difficulty: 1, words: ['CHORIS PAV', 'BHAJI PAV', 'CUTLET PAV', 'BHURJI PAV'] },
      { title: 'Goan Breads', difficulty: 2, words: ['PAV', 'POEE', 'POLI', 'SANNA'] },
      { title: 'Egg Plates', difficulty: 3, words: ['ROSS OMELETTE', 'OMELETTE', 'BHURJI', 'HALF FRY'] },
      { title: 'Shack Sides', difficulty: 4, words: ['PAPAD', 'SALAD', 'LIMBU', 'SOLKADI'] },
    ],
  },
  {
    id: 17,
    name: 'Islands & Birds',
    categories: [
      { title: 'Mandovi Isles', difficulty: 1, words: ['DIVAR', 'CHORAO', 'VANXIM', 'CUMBARJUA'] },
      { title: 'Salim Ali Watch', difficulty: 2, words: ['SALIM ALI', 'HERON', 'KINGFISHER', 'MANGROVE'] },
      { title: 'Crossings', difficulty: 3, words: ['FERRY', 'JETTY', 'BOAT', 'CYCLE'] },
      { title: 'River Life', difficulty: 4, words: ['MANDOVI', 'TIDE', 'SUNSET', 'BONDERAM'] },
    ],
  },
  {
    id: 18,
    name: 'Market Days',
    categories: [
      { title: 'Mapusa Friday', difficulty: 1, words: ['MAPUSA MARKET', 'FRIDAY', 'SPICE', 'CHORIZO'] },
      { title: 'Anjuna Finds', difficulty: 2, words: ['ANJUNA FLEA', 'WEDNESDAY', 'BEADS', 'INCENSE'] },
      { title: 'Saturday Night', difficulty: 3, words: ['ARPORA', 'SATURDAY', 'LANTERN', 'BARGAIN'] },
      { title: 'Carry Home', difficulty: 4, words: ['KAJU', 'FENI', 'TEE', 'MAGNET'] },
    ],
  },
  {
    id: 19,
    name: 'Sacred Goa',
    categories: [
      { title: 'Whitewashed Churches', difficulty: 1, words: ['BOM JESUS', 'SE CATHEDRAL', 'MILAGRES', 'MAE DE DEUS'] },
      { title: 'Temple Courtyard', difficulty: 2, words: ['MANGESHI', 'SHANTADURGA', 'RAMNATHI', 'NAGESHI'] },
      { title: 'Zatra Day', difficulty: 3, words: ['ZATRA', 'BAND', 'FLAG', 'PROCESSION'] },
      { title: 'Shared Offerings', difficulty: 4, words: ['FLOWERS', 'COCONUT', 'CANDLE', 'AARTI'] },
    ],
  },
  {
    id: 20,
    name: 'Susegad Sunday',
    categories: [
      { title: 'Slow Morning', difficulty: 1, words: ['POHA', 'POEE', 'CHAI', 'BALCAO'] },
      { title: 'Long Lunch', difficulty: 2, words: ['FISH THALI', 'KHATKHATE', 'SOLKADI', 'FENI'] },
      { title: 'Siesta', difficulty: 3, words: ['SUSEGAD', 'HAMMOCK', 'FAN', 'SHADE'] },
      { title: 'Goan Excuses', difficulty: 4, words: ['PAACH MINTAN', 'MAGIR', 'NAKA', 'PATRAO'] },
    ],
  },
  {
    id: 21,
    name: 'North to South',
    categories: [
      { title: 'Pernem Coast', difficulty: 1, words: ['ARAMBOL', 'QUERIM', 'MANDREM', 'MORJIM'] },
      { title: 'Bardez Coast', difficulty: 2, words: ['CANDOLIM', 'CALANGUTE', 'BAGA', 'SINQUERIM'] },
      { title: 'Salcete Coast', difficulty: 3, words: ['COLVA', 'BENAULIM', 'VARCA', 'MOBOR'] },
      { title: 'Canacona Coast', difficulty: 4, words: ['PALOLEM', 'AGONDA', 'GALGIBAGA', 'POINGUINIM'] },
    ],
  },
  {
    id: 22,
    name: 'All of Goa Plate',
    categories: [
      { title: 'Catholic Classics', difficulty: 1, words: ['VINDALOO', 'SORPOTEL', 'CHORIZO', 'BALCHAO'] },
      { title: 'Saraswat Classics', difficulty: 2, words: ['KHATKHATE', 'HOOMAN', 'AMBADE', 'PATOLEO'] },
      { title: 'Kokum Line', difficulty: 3, words: ['SOLKADI', 'KOKUM', 'AMSOL', 'KOKUM SODA'] },
      { title: 'Coconut Dishes', difficulty: 4, words: ['XACUTI', 'BEBINKA', 'DODOL', 'FOGAD'] },
    ],
  },
  {
    id: 23,
    name: 'Mando Night',
    categories: [
      { title: 'Goan Song', difficulty: 1, words: ['MANDO', 'DULPOD', 'DEKNNI', 'FUGDI'] },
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
      { title: 'Headlands', difficulty: 3, words: ['SINQUERIM', 'VAGATOR', 'BOGMALO', 'PALOLEM'] },
      { title: 'What You See', difficulty: 4, words: ['ARABIAN SEA', 'LIGHTHOUSE', 'BASTION', 'CLIFF'] },
    ],
  },
  {
    id: 25,
    name: 'Breakfast, Patrao',
    categories: [
      { title: 'Goan Breakfast', difficulty: 1, words: ['POEE', 'POHA', 'BHAJI PAV', 'SANNA'] },
      { title: 'Cafe Orders', difficulty: 2, words: ['CHAI', 'KAAPI', 'TOAST', 'OMELETTE'] },
      { title: 'Ross Plate', difficulty: 3, words: ['ROSS OMELETTE', 'ONION', 'CHILLI', 'BUTTER'] },
      { title: 'Poder Round', difficulty: 4, words: ['PODER', 'BASKET', 'CYCLE', 'HORN'] },
    ],
  },
  {
    id: 26,
    name: 'Casino & Cruise',
    categories: [
      { title: 'Mandovi Nights', difficulty: 1, words: ['CASINO', 'CRUISE', 'MANDOVI', 'PANJIM'] },
      { title: 'Onboard', difficulty: 2, words: ['DANCE', 'LIGHTS', 'BUFFET', 'DECK'] },
      { title: 'River Banks', difficulty: 3, words: ['CAMPAL', 'RIBANDAR', 'DIVAR', 'CHORAO'] },
      { title: 'After the Boat', difficulty: 4, words: ['FONTAINHAS', 'FENI', 'MIRAMAR', 'SCOOTER'] },
    ],
  },
  {
    id: 27,
    name: 'Rice & Kokum',
    categories: [
      { title: 'Goan Rice', difficulty: 1, words: ['UKDDEM', 'RED RICE', 'XIT', 'PEZ'] },
      { title: 'Koddi Bowl', difficulty: 2, words: ['HOOMAN', 'SOLKADI', 'KODI', 'AMBAT'] },
      { title: 'Morning Plate', difficulty: 3, words: ['POHA', 'CHAI', 'SANNA', 'BHAJI PAV'] },
      { title: 'Khazan Fields', difficulty: 4, words: ['PADDY', 'MONSOON', 'KHAZAN', 'BUND'] },
    ],
  },
  {
    id: 28,
    name: 'Flea & Fashion',
    categories: [
      { title: 'Anjuna Finds', difficulty: 1, words: ['ANJUNA FLEA', 'BEADS', 'SARONG', 'INCENSE'] },
      { title: 'goashirts Makes', difficulty: 2, words: ['TEE', 'PRINT', 'CUSTOM', 'COTTON'] },
      { title: 'Beach Wear', difficulty: 3, words: ['KAFTAN', 'SHORTS', 'HAT', 'SLIPPERS'] },
      { title: 'Market Days', difficulty: 4, words: ['WEDNESDAY', 'SATURDAY', 'FRIDAY', 'NIGHT'] },
    ],
  },
  {
    id: 29,
    name: 'Last Ferry',
    categories: [
      { title: 'Missed It', difficulty: 1, words: ['FERRY', 'JETTY', 'LAST', 'TIDE'] },
      { title: 'Wait It Out', difficulty: 2, words: ['CHAI', 'PAACH MINTAN', 'MAGIR', 'SUSEGAD'] },
      { title: 'Island Bound', difficulty: 3, words: ['DIVAR', 'CHORAO', 'VANXIM', 'CUMBARJUA'] },
      { title: 'Other Crossings', difficulty: 4, words: ['ZUARI', 'PONDA', 'BORIM', 'AGASSAIM'] },
    ],
  },
  {
    id: 30,
    name: 'Proper Goan',
    categories: [
      { title: 'Say It Like Here', difficulty: 1, words: ['SUSEGAD', 'PATRAO', 'AMCHE', 'MOG'] },
      { title: 'Taste of Goa', difficulty: 2, words: ['FISH THALI', 'KHATKHATE', 'FENI', 'BEBINKA'] },
      { title: 'Goa Forever', difficulty: 3, words: ['PALOLEM', 'MANGESHI', 'DUDHSAGAR', 'PANJIM'] },
      { title: 'The goashirts Set', difficulty: 4, words: ['GOASHIRTS', 'PAACH MINTAN', 'TEE', 'CUSTOM'] },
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
