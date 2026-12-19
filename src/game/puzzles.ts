import type { Puzzle } from './types'

export const PUZZLES: Puzzle[] = [
  {
    id: 1,
    name: 'Sunday at the Shack',
    categories: [
      { title: 'Goan Breads', difficulty: 1, words: ['POEE', 'PAV', 'UNDE', 'KANKON'] },
      { title: 'Pork & Chilli', difficulty: 2, words: ['SORPOTEL', 'VINDALOO', 'CHORIS', 'BALCHAO'] },
      { title: 'Coconut Curries', difficulty: 3, words: ['XACUTI', 'CAFREAL', 'RECHEADO', 'CALDIN'] },
      { title: 'Shack Favourites', difficulty: 4, words: ['CHORIS PAV', 'ROZ OMELETTE', 'FISH THALI', 'PRAWN FRY'] },
    ],
  },
  {
    id: 2,
    name: 'Cashew & Kokum',
    categories: [
      { title: 'Cashew Harvest', difficulty: 1, words: ['KAJU', 'BIBE', 'FENI', 'URRAK'] },
      { title: 'Kokum Coolers', difficulty: 2, words: ['SOLKADI', 'KOKUM', 'AMSOL', 'KOKUM SODA'] },
      { title: 'Beach Bar Call', difficulty: 3, words: ['KINGS', 'TONIC', 'LIME', 'ICE'] },
      { title: 'One More, Re', difficulty: 4, words: ['PATRAO', 'BABA', 'RE', 'MARE'] },
    ],
  },
  {
    id: 3,
    name: 'Rivers & Ramparts',
    categories: [
      { title: 'Goan Forts', difficulty: 1, words: ['AGUADA', 'CHAPORA', 'REIS MAGOS', 'CABO DE RAMA'] },
      { title: 'Goan Rivers', difficulty: 2, words: ['MANDOVI', 'ZUARI', 'SAL', 'TIRACOL'] },
      { title: 'Fort Neighbours', difficulty: 3, words: ['CANDOLIM', 'SINQUERIM', 'VAGATOR', 'DIVAR'] },
      { title: 'On the Mandovi', difficulty: 4, words: ['FERRY', 'CASINO', 'SUNSET', 'CROCODILE'] },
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
    name: 'Feast & Flag',
    categories: [
      { title: 'Goa Festivals', difficulty: 1, words: ['SAO JOAO', 'SHIGMO', 'CARNAVAL', 'BONDERAM'] },
      { title: 'Sao Joao Day', difficulty: 2, words: ['WELL', 'CROWN', 'LEAVES', 'MONSOON'] },
      { title: 'Carnival Kit', difficulty: 3, words: ['FLOAT', 'MASK', 'DRUM', 'KING MOMO'] },
      { title: 'Bonderam on Divar', difficulty: 4, words: ['FLAG', 'DIVAR', 'PARADE', 'RIVALRY'] },
    ],
  },
  {
    id: 7,
    name: 'Town Hopping',
    categories: [
      { title: 'Bardez Villages', difficulty: 1, words: ['ASSAGAO', 'SIOLIM', 'ALDONA', 'SALIGAO'] },
      { title: 'Big Towns', difficulty: 2, words: ['PANJIM', 'MAPUSA', 'MARGAO', 'PONDA'] },
      { title: 'Panjim Quarters', difficulty: 3, words: ['FONTAINHAS', 'ALTINO', 'CAMPAL', 'MIRAMAR'] },
      { title: 'Market Clues', difficulty: 4, words: ['FRIDAY', 'SATURDAY', 'SPICE', 'STALL'] },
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
    name: 'After Dinner',
    categories: [
      { title: 'Goan Sweets', difficulty: 1, words: ['BEBINKA', 'DODOL', 'SERRADURA', 'BAATH'] },
      { title: 'Christmas Tray', difficulty: 2, words: ['KULKUL', 'NEUREOS', 'NEVRI', 'KIDYO'] },
      { title: 'Sweet Pantry', difficulty: 3, words: ['COCONUT', 'JAGGERY', 'CASHEW', 'EGG'] },
      { title: 'Bakery Case', difficulty: 4, words: ['POEE', 'PAV', 'BOL', 'PASTEL'] },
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
    name: 'Fish Curry Rice',
    categories: [
      { title: 'The Daily Plate', difficulty: 1, words: ['FISH CURRY', 'RICE', 'SOLKADI', 'FRIED FISH'] },
      { title: 'Catch of the Day', difficulty: 2, words: ['KINGFISH', 'POMFRET', 'MACKEREL', 'PRAWNS'] },
      { title: 'Coastal Prep', difficulty: 3, words: ['RECHEADO', 'CALDIN', 'AMBOTIK', 'BALCHAO'] },
      { title: 'Sour Notes', difficulty: 4, words: ['KOKUM', 'TAMARIND', 'VINAGRE', 'LIMBU'] },
    ],
  },
  {
    id: 12,
    name: 'Latin Quarter',
    categories: [
      { title: 'Fontainhas Walls', difficulty: 1, words: ['FONTAINHAS', 'OCHRE', 'AZULEJO', 'BALCAO'] },
      { title: 'Panjim Spots', difficulty: 2, words: ['CAMPAL', 'ALTINO', 'MIRAMAR', 'RIBANDAR'] },
      { title: 'Old Goa', difficulty: 3, words: ['SE CATHEDRAL', 'BOM JESUS', 'VELHA GOA', 'RUINS'] },
      { title: 'Portuguese Echoes', difficulty: 4, words: ['VARANDA', 'SOBRADO', 'IGREJA', 'PRACA'] },
    ],
  },
  {
    id: 13,
    name: 'Green Season',
    categories: [
      { title: 'Rains Arrive', difficulty: 1, words: ['PAUS', 'MONSOON', 'CLOUD', 'THUNDER'] },
      { title: 'Sao Joao', difficulty: 2, words: ['WELL', 'CROWN', 'LEAP', 'JUNE'] },
      { title: 'Wet Roads', difficulty: 3, words: ['POTHOLE', 'SCOOTER', 'PONCHO', 'MUD'] },
      { title: 'Indoor Goa', difficulty: 4, words: ['CHAI', 'BEBINKA', 'FENI', 'CARROM'] },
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
    name: 'Spice Route',
    categories: [
      { title: 'Spice Farm', difficulty: 1, words: ['PEPPER', 'NUTMEG', 'CARDAMOM', 'CINNAMON'] },
      { title: 'Masala Classics', difficulty: 2, words: ['XACUTI', 'CAFREAL', 'VINDALOO', 'RECHEADO'] },
      { title: 'Heat Source', difficulty: 3, words: ['CHILLI', 'KASHMIRI', 'TEJA', 'BEDGI'] },
      { title: 'Plantation Towns', difficulty: 4, words: ['PONDA', 'QUEPEM', 'SANGUEM', 'CURCHOREM'] },
    ],
  },
  {
    id: 16,
    name: 'Shack Menu',
    categories: [
      { title: 'Pav Specials', difficulty: 1, words: ['CHORIS PAV', 'CUTLET PAV', 'BHURJI PAV', 'KEEMA PAV'] },
      { title: 'Goan Breads', difficulty: 2, words: ['PAV', 'POEE', 'UNDE', 'KANKON'] },
      { title: 'Egg Plates', difficulty: 3, words: ['ROZ OMELETTE', 'OMELETTE', 'BHURJI', 'HALF FRY'] },
      { title: 'Shack Sides', difficulty: 4, words: ['PAPAD', 'SALAD', 'LIMBU', 'SOLKADI'] },
    ],
  },
  {
    id: 17,
    name: 'Island Time',
    categories: [
      { title: 'Mandovi Isles', difficulty: 1, words: ['DIVAR', 'CHORAO', 'VANXIM', 'CUMBARJUA'] },
      { title: 'Crossings', difficulty: 2, words: ['FERRY', 'JETTY', 'BOAT', 'PONTOON'] },
      { title: 'Divar Days', difficulty: 3, words: ['BONDERAM', 'CHURCH', 'PADDY', 'CYCLE'] },
      { title: 'River Life', difficulty: 4, words: ['MANDOVI', 'TIDE', 'HERON', 'SUNSET'] },
    ],
  },
  {
    id: 18,
    name: 'Night Market',
    categories: [
      { title: 'Saturday Night', difficulty: 1, words: ['ARPORA', 'SATURDAY', 'LANTERN', 'BARGAIN'] },
      { title: 'Anjuna Finds', difficulty: 2, words: ['ANJUNA', 'WEDNESDAY', 'JEWEL', 'INCENSE'] },
      { title: 'Mapusa Friday', difficulty: 3, words: ['MAPUSA', 'FRIDAY', 'SPICE', 'CHORIS'] },
      { title: 'Carry Home', difficulty: 4, words: ['KAJU', 'FENI', 'TEE', 'MAGNET'] },
    ],
  },
  {
    id: 19,
    name: 'Church & Feast',
    categories: [
      { title: 'Whitewashed Churches', difficulty: 1, words: ['BOM JESUS', 'SE CATHEDRAL', 'MAE DE DEUS', 'MILAGRES'] },
      { title: 'Feast Table', difficulty: 2, words: ['SORPOTEL', 'BEBINKA', 'POEE', 'FENI'] },
      { title: 'Zatra Day', difficulty: 3, words: ['ZATRA', 'BAND', 'FLAG', 'PROCESSION'] },
      { title: 'Fort Chapels', difficulty: 4, words: ['REIS MAGOS', 'AGUADA', 'CHAPORA', 'CABO DE RAMA'] },
    ],
  },
  {
    id: 20,
    name: 'Susegad Sunday',
    categories: [
      { title: 'Slow Morning', difficulty: 1, words: ['POEE', 'CHAI', 'PAPER', 'BALCAO'] },
      { title: 'Long Lunch', difficulty: 2, words: ['XACUTI', 'RICE', 'SOLKADI', 'FENI'] },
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
    name: 'Sour, Hot, Sweet',
    categories: [
      { title: 'Vinegar Dishes', difficulty: 1, words: ['VINDALOO', 'BALCHAO', 'SORPOTEL', 'CHORIS'] },
      { title: 'Coconut Dishes', difficulty: 2, words: ['XACUTI', 'BEBINKA', 'DODOL', 'FOGAD'] },
      { title: 'Kokum Line', difficulty: 3, words: ['SOLKADI', 'KOKUM', 'AMSOL', 'AMBOTIK'] },
      { title: 'Jaggery Sweets', difficulty: 4, words: ['NEUREOS', 'KULKUL', 'BAATH', 'JAGGERY'] },
    ],
  },
  {
    id: 23,
    name: 'Mando Night',
    categories: [
      { title: 'Goan Song', difficulty: 1, words: ['MANDO', 'DULPOD', 'DEKNNI', 'FUGDI'] },
      { title: 'Instruments', difficulty: 2, words: ['GHUMAT', 'GUITAR', 'VIOLIN', 'DRUM'] },
      { title: 'Shigmo Street', difficulty: 3, words: ['SHIGMO', 'FLOAT', 'COLOUR', 'ROMTAMEL'] },
      { title: 'Village Evening', difficulty: 4, words: ['TIATR', 'KANTAR', 'CHURCH', 'MAAND'] },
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
      { title: 'Goan Breakfast', difficulty: 1, words: ['POEE', 'PAV', 'CHORIS', 'BHURJI'] },
      { title: 'Cafe Orders', difficulty: 2, words: ['CHAI', 'KAAPI', 'TOAST', 'OMELETTE'] },
      { title: 'Roz Plate', difficulty: 3, words: ['ROZ OMELETTE', 'ONION', 'CHILLI', 'BUTTER'] },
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
    name: 'Red Rice & Poi',
    categories: [
      { title: 'Goan Rice', difficulty: 1, words: ['UKDDEM', 'RED RICE', 'XIT', 'PEZ'] },
      { title: 'Koddi Bowl', difficulty: 2, words: ['KODI', 'SOLKADI', 'HOOMAN', 'AMBAT'] },
      { title: 'Poi Plate', difficulty: 3, words: ['POEE', 'CHAI', 'BUTTER', 'CHORIS'] },
      { title: 'Khazan Fields', difficulty: 4, words: ['PADDY', 'MONSOON', 'KHAZAN', 'BUND'] },
    ],
  },
  {
    id: 28,
    name: 'Flea & Fashion',
    categories: [
      { title: 'Anjuna Finds', difficulty: 1, words: ['ANJUNA', 'FLEA', 'BEADS', 'SARONG'] },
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
      { title: 'Taste of Goa', difficulty: 2, words: ['POEE', 'XACUTI', 'FENI', 'BEBINKA'] },
      { title: 'Goa Forever', difficulty: 3, words: ['MANDOVI', 'PALOLEM', 'FONTAINHAS', 'AGUADA'] },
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
