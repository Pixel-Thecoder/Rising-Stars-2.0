import { Confederation, Country, LeagueRuleSet } from '../types/game';

export interface CountrySeed {
  id: string;
  name: string;
  code: string;
  flag: string;
  confederation: Confederation;
  fifaRanking: number;
  rankingPoints: number;
  youthRating: number;
  firstNames: string[];
  surnames: string[];
  hometowns: string[];
}

export interface LeagueSeed {
  id: string;
  name: string;
  countryId: string;
  tier: number;
  isYouth: boolean;
  youthLevel?: 'U18' | 'U19' | 'U21' | 'U23' | 'Reserve';
  reputation: number;
  clubCount: number;
  realClubs: { name: string; shortName: string; rep: number; stadium: string; capacity: number; primary: string; secondary: string }[];
  cityPool: string[];
  suffixPool: string[];
  rules: LeagueRuleSet;
}

export interface CupSeed {
  id: string;
  name: string;
  type: 'Domestic Cup' | 'Super Cup' | 'Youth Cup' | 'Continental' | 'Youth Continental';
  countryId?: string;
  confederation?: Confederation;
  prizeMoney: number;
  reputation: number;
  isHistorical?: boolean;
}

const DEFAULT_RULES = (promo: number, playoff: number, rel: number, cont: number): LeagueRuleSet => ({
  promotionSpots: promo,
  playoffSpots: playoff,
  relegationSpots: rel,
  continentalSpots: cont,
  tiebreakerOrder: ['points', 'gd', 'gf', 'h2h'],
});

export const COUNTRY_SEEDS: CountrySeed[] = [
  {
    id: 'eng', name: 'England', code: 'ENG', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', confederation: 'UEFA', fifaRanking: 4, rankingPoints: 1812, youthRating: 90,
    firstNames: ['Oliver', 'Harry', 'Jude', 'Bukayo', 'Cole', 'Phil', 'Declan', 'Marcus', 'Jack', 'Mason', 'Ethan', 'Kobbie', 'Liam', 'Noah', 'Charlie', 'Alfie', 'Harvey', 'Lewis'],
    surnames: ['Smith', 'Walker', 'Stones', 'Rice', 'Foden', 'Palmer', 'Bellingham', 'Watkins', 'Bowen', 'Mainoo', 'Gordon', 'Wharton', 'Taylor', 'Clarke', 'Wright', 'Evans', 'Harrison', 'Bennett'],
    hometowns: ['London', 'Manchester', 'Liverpool', 'Birmingham', 'Leeds', 'Sheffield', 'Newcastle', 'Bristol', 'Nottingham'],
  },
  {
    id: 'esp', name: 'Spain', code: 'ESP', flag: '🇪🇸', confederation: 'UEFA', fifaRanking: 3, rankingPoints: 1835, youthRating: 94,
    firstNames: ['Lamine', 'Pedri', 'Gavi', 'Pablo', 'Nico', 'Dani', 'Rodri', 'Alvaro', 'Carlos', 'Hugo', 'Marcos', 'Mateo', 'Pau', 'Fermin', 'Marc', 'Iker', 'Alejandro', 'Sergio'],
    surnames: ['Garcia', 'Martinez', 'Lopez', 'Sanchez', 'Perez', 'Gomez', 'Ruiz', 'Hernandez', 'Diaz', 'Moreno', 'Alvarez', 'Navarro', 'Torres', 'Morata', 'Cubarsi', 'Olmo', 'Merino'],
    hometowns: ['Madrid', 'Barcelona', 'Seville', 'Valencia', 'Bilbao', 'San Sebastian', 'Malaga', 'Vigo'],
  },
  {
    id: 'ger', name: 'Germany', code: 'GER', flag: '🇩🇪', confederation: 'UEFA', fifaRanking: 9, rankingPoints: 1738, youthRating: 89,
    firstNames: ['Jamal', 'Florian', 'Kai', 'Joshua', 'Leon', 'Julian', 'Lukas', 'Maximilian', 'Jonas', 'Tim', 'Felix', 'Nico', 'Aleksandar', 'Tom', 'Noah', 'Paul', 'Lennart', 'Moritz'],
    surnames: ['Muller', 'Weber', 'Meyer', 'Wagner', 'Becker', 'Hoffmann', 'Schafer', 'Koch', 'Richter', 'Klein', 'Wolf', 'Schroder', 'Neumann', 'Braun', 'Wirtz', 'Musiala', 'Kimmich'],
    hometowns: ['Munich', 'Berlin', 'Dortmund', 'Hamburg', 'Cologne', 'Frankfurt', 'Stuttgart', 'Leipzig'],
  },
  {
    id: 'ita', name: 'Italy', code: 'ITA', flag: '🇮🇹', confederation: 'UEFA', fifaRanking: 10, rankingPoints: 1726, youthRating: 86,
    firstNames: ['Nicolo', 'Federico', 'Alessandro', 'Lorenzo', 'Matteo', 'Davide', 'Gianluca', 'Riccardo', 'Marco', 'Andrea', 'Francesco', 'Simone', 'Tommaso', 'Luca', 'Gabriele', 'Samuele'],
    surnames: ['Rossi', 'Russo', 'Ferrari', 'Esposito', 'Bianchi', 'Romano', 'Colombo', 'Ricci', 'Marino', 'Greco', 'Bruno', 'Gallo', 'Conti', 'Barella', 'Bastoni', 'Chiesa', 'Calafiori'],
    hometowns: ['Rome', 'Milan', 'Turin', 'Naples', 'Florence', 'Bologna', 'Genoa', 'Bergamo'],
  },
  {
    id: 'fra', name: 'France', code: 'FRA', flag: '🇫🇷', confederation: 'UEFA', fifaRanking: 2, rankingPoints: 1859, youthRating: 95,
    firstNames: ['Kylian', 'Antoine', 'Eduardo', 'Aurelien', 'Warren', 'Bradley', 'Theo', 'William', 'Ousmane', 'Jules', 'Hugo', 'Enzo', 'Lucas', 'Mathys', 'Leny', 'Desire', 'Rayan'],
    surnames: ['Martin', 'Bernard', 'Thomas', 'Petit', 'Robert', 'Richard', 'Durand', 'Dubois', 'Moreau', 'Laurent', 'Simon', 'Michel', 'Lefebvre', 'Saliba', 'Camavinga', 'Barcola', 'Cherki'],
    hometowns: ['Paris', 'Lyon', 'Marseille', 'Lille', 'Nice', 'Monaco', 'Bordeaux', 'Rennes'],
  },
  {
    id: 'por', name: 'Portugal', code: 'POR', flag: '🇵🇹', confederation: 'UEFA', fifaRanking: 6, rankingPoints: 1768, youthRating: 91,
    firstNames: ['Rafael', 'Bruno', 'Bernardo', 'Diogo', 'Joao', 'Goncalo', 'Pedro', 'Ruben', 'Vitinha', 'Nuno', 'Francisco', 'Tiago', 'Rodrigo', 'Tomas', 'Geovany', 'Martim'],
    surnames: ['Silva', 'Santos', 'Ferreira', 'Pereira', 'Oliveira', 'Costa', 'Rodrigues', 'Martins', 'Sousa', 'Fernandes', 'Almeida', 'Ribeiro', 'Neves', 'Mendes', 'Conceicao', 'Inacio'],
    hometowns: ['Lisbon', 'Porto', 'Braga', 'Guimaraes', 'Coimbra', 'Faro'],
  },
  {
    id: 'ned', name: 'Netherlands', code: 'NED', flag: '🇳🇱', confederation: 'UEFA', fifaRanking: 7, rankingPoints: 1752, youthRating: 90,
    firstNames: ['Virgil', 'Frenkie', 'Cody', 'Xavi', 'Tijjani', 'Jurrien', 'Denzel', 'Jeremie', 'Ryan', 'Jorrel', 'Sem', 'Quinten', 'Micky', 'Brian', 'Daan', 'Sven'],
    surnames: ['De Jong', 'Van Dijk', 'Bakker', 'Jansen', 'Visser', 'Smit', 'Meijer', 'De Vries', 'Van der Berg', 'Simons', 'Reijnders', 'Timber', 'Gakpo', 'Hato', 'Gravenberch'],
    hometowns: ['Amsterdam', 'Rotterdam', 'Eindhoven', 'Utrecht', 'Alkmaar', 'Enschede'],
  },
  {
    id: 'sco', name: 'Scotland', code: 'SCO', flag: '🏴󠁧󠁢󠁳󠁣󠁴󠁿', confederation: 'UEFA', fifaRanking: 38, rankingPoints: 1495, youthRating: 74,
    firstNames: ['Andrew', 'Scott', 'John', 'Billy', 'Kieran', 'Callum', 'Lewis', 'Ryan', 'Aaron', 'Ben', 'Craig', 'Stuart', 'Ross', 'Fraser', 'Lennon', 'Rory'],
    surnames: ['Robertson', 'McTominay', 'McGinn', 'Gilmour', 'Tierney', 'McGregor', 'Ferguson', 'Christie', 'MacLeod', 'Campbell', 'Stewart', 'Murray', 'Wilson', 'Miller', 'Hendry'],
    hometowns: ['Glasgow', 'Edinburgh', 'Aberdeen', 'Dundee', 'Inverness'],
  },
  {
    id: 'bel', name: 'Belgium', code: 'BEL', flag: '🇧🇪', confederation: 'UEFA', fifaRanking: 8, rankingPoints: 1744, youthRating: 87,
    firstNames: ['Kevin', 'Jeremy', 'Amadou', 'Arthur', 'Lois', 'Johan', 'Romeo', 'Charles', 'Maxim', 'Zeno', 'Kobe', 'Matteo', 'Malick', 'Julien', 'Arne'],
    surnames: ['De Bruyne', 'Doku', 'Onana', 'Tielemans', 'Trossard', 'Lukaku', 'Lavia', 'Debast', 'De Ketelaere', 'Peeters', 'Janssens', 'Maes', 'Jacobs', 'Mertens', 'Vermeeren'],
    hometowns: ['Brussels', 'Bruges', 'Antwerp', 'Ghent', 'Liege', 'Genk'],
  },
  {
    id: 'tur', name: 'Turkey', code: 'TUR', flag: '🇹🇷', confederation: 'UEFA', fifaRanking: 26, rankingPoints: 1554, youthRating: 80,
    firstNames: ['Arda', 'Hakan', 'Kenan', 'Kerem', 'Orkun', 'Baris', 'Ferdi', 'Semih', 'Yunus', 'Can', 'Emre', 'Mert', 'Kaan', 'Ismail', 'Cengiz'],
    surnames: ['Guler', 'Calhanoglu', 'Yildiz', 'Akturkoglu', 'Kokcu', 'Yilmaz', 'Kadioglu', 'Kilicsoy', 'Demir', 'Kaya', 'Sahin', 'Celik', 'Ozkan', 'Aydin', 'Arslan'],
    hometowns: ['Istanbul', 'Ankara', 'Izmir', 'Trabzon', 'Bursa', 'Antalya'],
  },
  {
    id: 'rus', name: 'Russia', code: 'RUS', flag: '🇷🇺', confederation: 'UEFA', fifaRanking: 34, rankingPoints: 1510, youthRating: 78,
    firstNames: ['Aleksandr', 'Aleksei', 'Arsen', 'Maksim', 'Sergei', 'Dmitri', 'Ivan', 'Danil', 'Matvei', 'Konstantin', 'Fedor', 'Anton', 'Kirill', 'Nikita', 'Daniil'],
    surnames: ['Golovin', 'Miranchuk', 'Zakharyan', 'Glushenkov', 'Tyukavin', 'Safonov', 'Diveev', 'Barinov', 'Smirnov', 'Ivanov', 'Kuznetsov', 'Petrov', 'Sokolov', 'Volkov', 'Morozov'],
    hometowns: ['Moscow', 'Saint Petersburg', 'Krasnodar', 'Kazan', 'Rostov-on-Don', 'Yekaterinburg'],
  },
  {
    id: 'bra', name: 'Brazil', code: 'BRA', flag: '🇧🇷', confederation: 'CONMEBOL', fifaRanking: 5, rankingPoints: 1789, youthRating: 95,
    firstNames: ['Vinicius', 'Rodrygo', 'Endrick', 'Estevao', 'Bruno', 'Lucas', 'Gabriel', 'Raphinha', 'Savinho', 'Joao', 'Matheus', 'Pedro', 'Rafael', 'Vitor', 'Igor', 'Caio'],
    surnames: ['Silva', 'Santos', 'Oliveira', 'Souza', 'Rodrigues', 'Ferreira', 'Alves', 'Pereira', 'Lima', 'Gomes', 'Costa', 'Ribeiro', 'Martins', 'Barbosa', 'Rocha', 'Paqueta'],
    hometowns: ['Rio de Janeiro', 'Sao Paulo', 'Belo Horizonte', 'Porto Alegre', 'Salvador', 'Curitiba', 'Santos'],
  },
  {
    id: 'arg', name: 'Argentina', code: 'ARG', flag: '🇦🇷', confederation: 'CONMEBOL', fifaRanking: 1, rankingPoints: 1882, youthRating: 94,
    firstNames: ['Lionel', 'Julian', 'Lautaro', 'Alexis', 'Enzo', 'Rodrigo', 'Alejandro', 'Franco', 'Claudio', 'Valentin', 'Thiago', 'Nicolas', 'Cristian', 'Lisandro', 'Facundo', 'Mateo'],
    surnames: ['Alvarez', 'Martinez', 'Fernandez', 'Mac Allister', 'De Paul', 'Garnacho', 'Mastantuono', 'Echeverri', 'Almada', 'Romero', 'Gonzalez', 'Rodriguez', 'Lopez', 'Gomez', 'Diaz'],
    hometowns: ['Buenos Aires', 'Rosario', 'Cordoba', 'La Plata', 'Mendoza', 'Avellaneda'],
  },
  {
    id: 'usa', name: 'United States', code: 'USA', flag: '🇺🇸', confederation: 'CONCACAF', fifaRanking: 16, rankingPoints: 1658, youthRating: 81,
    firstNames: ['Christian', 'Weston', 'Tyler', 'Gio', 'Folarin', 'Ricardo', 'Yunus', 'Antonee', 'Chris', 'Brenden', 'Cavan', 'Diego', 'Paxten', 'Cade', 'Jack', 'Noah'],
    surnames: ['Pulisic', 'McKennie', 'Adams', 'Reyna', 'Balogun', 'Pepi', 'Musah', 'Robinson', 'Richards', 'Aaronson', 'Sullivan', 'Luna', 'McGlynn', 'Cowell', 'Smith', 'Miller'],
    hometowns: ['New York', 'Los Angeles', 'Chicago', 'Seattle', 'Philadelphia', 'Atlanta', 'Austin', 'Miami'],
  },
  {
    id: 'mex', name: 'Mexico', code: 'MEX', flag: '🇲🇽', confederation: 'CONCACAF', fifaRanking: 19, rankingPoints: 1624, youthRating: 82,
    firstNames: ['Santiago', 'Edson', 'Hirving', 'Raul', 'Luis', 'Orbelin', 'Cesar', 'Johan', 'Marcel', 'Gilberto', 'Obed', 'Diego', 'Rodrigo', 'Jesus', 'Alexis'],
    surnames: ['Gimenez', 'Alvarez', 'Lozano', 'Jimenez', 'Chavez', 'Pineda', 'Montes', 'Vasquez', 'Ruiz', 'Mora', 'Vargas', 'Hernandez', 'Garcia', 'Martinez', 'Reyes'],
    hometowns: ['Mexico City', 'Guadalajara', 'Monterrey', 'Pachuca', 'Toluca', 'Tijuana'],
  },
  {
    id: 'jpn', name: 'Japan', code: 'JPN', flag: '🇯🇵', confederation: 'AFC', fifaRanking: 15, rankingPoints: 1662, youthRating: 84,
    firstNames: ['Takefusa', 'Kaoru', 'Wataru', 'Ritsu', 'Takumi', 'Daichi', 'Ayase', 'Ao', 'Ko', 'Zion', 'Keito', 'Kota', 'Joel', 'Haruto', 'Ren', 'Sota'],
    surnames: ['Kubo', 'Mitoma', 'Endo', 'Doan', 'Minamino', 'Kamada', 'Ueda', 'Tanaka', 'Itakura', 'Suzuki', 'Nakamura', 'Sato', 'Takahashi', 'Watanabe', 'Ito'],
    hometowns: ['Tokyo', 'Osaka', 'Yokohama', 'Kawasaki', 'Nagoya', 'Kobe', 'Urawa'],
  },
  {
    id: 'kor', name: 'South Korea', code: 'KOR', flag: '🇰🇷', confederation: 'AFC', fifaRanking: 22, rankingPoints: 1588, youthRating: 81,
    firstNames: ['Heung-min', 'Kang-in', 'Min-jae', 'Jae-sung', 'Hee-chan', 'In-beom', 'Young-woo', 'Min-hyeok', 'Ji-sung', 'Jun-ho', 'Seung-ho', 'Do-young', 'Hyun-jun'],
    surnames: ['Son', 'Lee', 'Kim', 'Hwang', 'Park', 'Jung', 'Cho', 'Yang', 'Bae', 'Paik', 'Seol', 'Yoon', 'Kang', 'Han'],
    hometowns: ['Seoul', 'Busan', 'Ulsan', 'Suwon', 'Jeonju', 'Pohang', 'Incheon'],
  },
  {
    id: 'ksa', name: 'Saudi Arabia', code: 'KSA', flag: '🇸🇦', confederation: 'AFC', fifaRanking: 56, rankingPoints: 1425, youthRating: 72,
    firstNames: ['Salem', 'Firas', 'Saud', 'Hassan', 'Mohamed', 'Nasser', 'Musab', 'Faisal', 'Marwan', 'Abdullah', 'Ali', 'Sultan', 'Tariq', 'Khalid'],
    surnames: ['Al-Dawsari', 'Al-Buraikan', 'Abdulhamid', 'Al-Tambakti', 'Kanno', 'Al-Juwayr', 'Al-Ghamdi', 'Al-Sahafi', 'Al-Shehri', 'Al-Qahtani', 'Al-Harbi', 'Al-Shahrani'],
    hometowns: ['Riyadh', 'Jeddah', 'Dammam', 'Khobar', 'Buraydah'],
  },
  {
    id: 'egy', name: 'Egypt', code: 'EGY', flag: '🇪🇬', confederation: 'CAF', fifaRanking: 31, rankingPoints: 1525, youthRating: 77,
    firstNames: ['Mohamed', 'Omar', 'Mostafa', 'Mahmoud', 'Emam', 'Ahmed', 'Zizo', 'Tarek', 'Ibrahim', 'Hamza', 'Karim', 'Youssef', 'Marwan', 'Osama'],
    surnames: ['Salah', 'Marmoush', 'Mohamed', 'Trezeguet', 'Ashour', 'Fathi', 'El-Shenawy', 'Abdelmonem', 'Adel', 'Sobhi', 'Hassan', 'Mansour', 'Gabr'],
    hometowns: ['Cairo', 'Alexandria', 'Giza', 'Port Said', 'Ismailia'],
  },
  {
    id: 'mar', name: 'Morocco', code: 'MAR', flag: '🇲🇦', confederation: 'CAF', fifaRanking: 14, rankingPoints: 1681, youthRating: 85,
    firstNames: ['Achraf', 'Brahim', 'Sofyan', 'Youssef', 'Azzedine', 'Bilal', 'Eliesse', 'Yassine', 'Nayef', 'Noussair', 'Abde', 'Adam', 'Ilias', 'Hamza'],
    surnames: ['Hakimi', 'Diaz', 'Amrabat', 'En-Nesyri', 'Ounahi', 'El Khannouss', 'Ben Seghir', 'Bounou', 'Aguerd', 'Mazraoui', 'Ezzalzouli', 'Ziyech', 'Saiss', 'Igamane'],
    hometowns: ['Casablanca', 'Rabat', 'Marrakesh', 'Tangier', 'Fez', 'Agadir'],
  },
  {
    id: 'aus', name: 'Australia', code: 'AUS', flag: '🇦🇺', confederation: 'AFC', fifaRanking: 25, rankingPoints: 1562, youthRating: 74,
    firstNames: ['Mathew', 'Jackson', 'Harry', 'Craig', 'Riley', 'Nestory', 'Jordan', 'Aiden', 'Cameron', 'Connor', 'Keanu', 'Lachlan', 'Mitchell', 'Kusini'],
    surnames: ['Ryan', 'Irvine', 'Souttar', 'Goodwin', 'McGree', 'Irankunda', 'Bos', 'O\'Neill', 'Burgess', 'Metcalfe', 'Baccus', 'Duke', 'Yengi', 'Kuol'],
    hometowns: ['Sydney', 'Melbourne', 'Brisbane', 'Adelaide', 'Perth'],
  },
];

// Additional nations for rich 48-team World Cup & global transfers
export const EXTRA_COUNTRIES: CountrySeed[] = [
  { id: 'col', name: 'Colombia', code: 'COL', flag: '🇨🇴', confederation: 'CONMEBOL', fifaRanking: 12, rankingPoints: 1695, youthRating: 85, firstNames: ['Luis', 'James', 'Jhon', 'Richard', 'Daniel', 'Yaser', 'Camilo'], surnames: ['Diaz', 'Rodriguez', 'Duran', 'Rios', 'Munoz', 'Asprilla', 'Lucumi'], hometowns: ['Bogota', 'Medellin', 'Cali'] },
  { id: 'uru', name: 'Uruguay', code: 'URU', flag: '🇺🇾', confederation: 'CONMEBOL', fifaRanking: 11, rankingPoints: 1708, youthRating: 87, firstNames: ['Federico', 'Darwin', 'Ronald', 'Manuel', 'Rodrigo', 'Facundo'], surnames: ['Valverde', 'Nunez', 'Araujo', 'Ugarte', 'Bentancur', 'Pellistri'], hometowns: ['Montevideo', 'Salto'] },
  { id: 'cro', name: 'Croatia', code: 'CRO', flag: '🇭🇷', confederation: 'UEFA', fifaRanking: 13, rankingPoints: 1690, youthRating: 84, firstNames: ['Luka', 'Josko', 'Mateo', 'Martin', 'Petar', 'Lovro'], surnames: ['Modric', 'Gvardiol', 'Kovacic', 'Baturina', 'Sucic', 'Majer'], hometowns: ['Zagreb', 'Split'] },
  { id: 'sui', name: 'Switzerland', code: 'SUI', flag: '🇨🇭', confederation: 'UEFA', fifaRanking: 17, rankingPoints: 1648, youthRating: 82, firstNames: ['Granit', 'Manuel', 'Dan', 'Fabian', 'Gregor', 'Ardon'], surnames: ['Xhaka', 'Akanji', 'Ndoye', 'Rieder', 'Kobel', 'Jashari'], hometowns: ['Zurich', 'Basel', 'Geneva'] },
  { id: 'den', name: 'Denmark', code: 'DEN', flag: '🇩🇰', confederation: 'UEFA', fifaRanking: 20, rankingPoints: 1612, youthRating: 82, firstNames: ['Rasmus', 'Christian', 'Morten', 'Mikkel', 'Patrick', 'Andreas'], surnames: ['Hojlund', 'Eriksen', 'Hjulmand', 'Damsgaard', 'Dorgu', 'Christensen'], hometowns: ['Copenhagen', 'Aarhus'] },
  { id: 'aut', name: 'Austria', code: 'AUT', flag: '🇦🇹', confederation: 'UEFA', fifaRanking: 21, rankingPoints: 1601, youthRating: 79, firstNames: ['David', 'Marcel', 'Konrad', 'Christoph', 'Nicolas', 'Patrick'], surnames: ['Alaba', 'Sabitzer', 'Laimer', 'Baumgartner', 'Seiwald', 'Wimmer'], hometowns: ['Vienna', 'Salzburg', 'Graz'] },
  { id: 'sen', name: 'Senegal', code: 'SEN', flag: '🇸🇳', confederation: 'CAF', fifaRanking: 18, rankingPoints: 1635, youthRating: 83, firstNames: ['Sadio', 'Nicolas', 'Pape', 'Iliman', 'Kalidou', 'Lamine'], surnames: ['Mane', 'Jackson', 'Sarr', 'Ndiaye', 'Koulibaly', 'Camara'], hometowns: ['Dakar', 'Thies'] },
  { id: 'nga', name: 'Nigeria', code: 'NGA', flag: '🇳🇬', confederation: 'CAF', fifaRanking: 28, rankingPoints: 1545, youthRating: 83, firstNames: ['Victor', 'Ademola', 'Alex', 'Wilfred', 'Calvin', 'Samuel'], surnames: ['Osimhen', 'Lookman', 'Iwobi', 'Ndidi', 'Bassey', 'Chukwueze'], hometowns: ['Lagos', 'Abuja'] },
  { id: 'can', name: 'Canada', code: 'CAN', flag: '🇨🇦', confederation: 'CONCACAF', fifaRanking: 30, rankingPoints: 1530, youthRating: 76, firstNames: ['Alphonso', 'Jonathan', 'Stephen', 'Tajon', 'Ismael', 'Moise'], surnames: ['Davies', 'David', 'Eustaquio', 'Buchanan', 'Kone', 'Bombito'], hometowns: ['Toronto', 'Vancouver', 'Montreal'] },
  { id: 'nor', name: 'Norway', code: 'NOR', flag: '🇳🇴', confederation: 'UEFA', fifaRanking: 24, rankingPoints: 1570, youthRating: 82, firstNames: ['Erling', 'Martin', 'Antonio', 'Oscar', 'Sander', 'Julian'], surnames: ['Haaland', 'Odegaard', 'Nusa', 'Bobb', 'Berge', 'Ryerson'], hometowns: ['Oslo', 'Bergen'] },
  { id: 'pol', name: 'Poland', code: 'POL', flag: '🇵🇱', confederation: 'UEFA', fifaRanking: 29, rankingPoints: 1536, youthRating: 78, firstNames: ['Robert', 'Piotr', 'Nicola', 'Jakub', 'Sebastian', 'Kacper'], surnames: ['Lewandowski', 'Zielinski', 'Zalewski', 'Kiwior', 'Szymanski', 'Urbanski'], hometowns: ['Warsaw', 'Krakow'] },
  { id: 'swe', name: 'Sweden', code: 'SWE', flag: '🇸🇪', confederation: 'UEFA', fifaRanking: 27, rankingPoints: 1549, youthRating: 81, firstNames: ['Alexander', 'Viktor', 'Dejan', 'Lucas', 'Hugo', 'Anthony'], surnames: ['Isak', 'Gyokeres', 'Kulusevski', 'Bergvall', 'Larsson', 'Elanga'], hometowns: ['Stockholm', 'Gothenburg'] },
  { id: 'ecu', name: 'Ecuador', code: 'ECU', flag: '🇪🇨', confederation: 'CONMEBOL', fifaRanking: 23, rankingPoints: 1576, youthRating: 83, firstNames: ['Moises', 'Piero', 'Kendry', 'Willian', 'Pervis', 'Enner'], surnames: ['Caicedo', 'Hincapie', 'Paez', 'Pacho', 'Estupinan', 'Valencia'], hometowns: ['Quito', 'Guayaquil'] },
  { id: 'civ', name: 'Ivory Coast', code: 'CIV', flag: '🇨🇮', confederation: 'CAF', fifaRanking: 32, rankingPoints: 1519, youthRating: 81, firstNames: ['Franck', 'Simon', 'Amad', 'Ousmane', 'Seko', 'Karim'], surnames: ['Kessie', 'Adingra', 'Diallo', 'Diomande', 'Fofana', 'Konate'], hometowns: ['Abidjan'] },
  { id: 'irn', name: 'Iran', code: 'IRN', flag: '🇮🇷', confederation: 'AFC', fifaRanking: 20, rankingPoints: 1615, youthRating: 75, firstNames: ['Mehdi', 'Sardar', 'Saman', 'Alireza', 'Mohammad', 'Saeid'], surnames: ['Taremi', 'Azmoun', 'Ghoddos', 'Jahanbakhsh', 'Mohebi', 'Ezatolahi'], hometowns: ['Tehran'] },
  { id: 'nzl', name: 'New Zealand', code: 'NZL', flag: '🇳🇿', confederation: 'OFC', fifaRanking: 78, rankingPoints: 1308, youthRating: 68, firstNames: ['Chris', 'Liberato', 'Marko', 'Sarpreet', 'Tyler', 'Alex'], surnames: ['Wood', 'Cacace', 'Stamenic', 'Singh', 'Bindon', 'Paulsen'], hometowns: ['Auckland', 'Wellington'] },
  { id: 'chi', name: 'Chile', code: 'CHI', flag: '🇨🇱', confederation: 'CONMEBOL', fifaRanking: 42, rankingPoints: 1472, youthRating: 76, firstNames: ['Alexis', 'Ben', 'Dario', 'Felipe', 'Vicente', 'Gabriel'], surnames: ['Sanchez', 'Brereton', 'Osorio', 'Loyola', 'Pizarro', 'Suazo'], hometowns: ['Santiago'] },
  { id: 'par', name: 'Paraguay', code: 'PAR', flag: '🇵🇾', confederation: 'CONMEBOL', fifaRanking: 45, rankingPoints: 1458, youthRating: 76, firstNames: ['Julio', 'Miguel', 'Diego', 'Omar', 'Gustavo', 'Ramon'], surnames: ['Enciso', 'Almiron', 'Gomez', 'Alderete', 'Gomez', 'Sosa'], hometowns: ['Asuncion'] },
  { id: 'per', name: 'Peru', code: 'PER', flag: '🇵🇪', confederation: 'CONMEBOL', fifaRanking: 40, rankingPoints: 1480, youthRating: 74, firstNames: ['Gianluca', 'Renato', 'Luis', 'Piero', 'Marcos', 'Oliver'], surnames: ['Lapadula', 'Tapia', 'Advincula', 'Quispe', 'Lopez', 'Sonne'], hometowns: ['Lima'] },
  { id: 'ven', name: 'Venezuela', code: 'VEN', flag: '🇻🇪', confederation: 'CONMEBOL', fifaRanking: 44, rankingPoints: 1463, youthRating: 75, firstNames: ['Salomon', 'Yeferson', 'Yangel', 'Telasco', 'Jon', 'Jefferson'], surnames: ['Rondon', 'Soteldo', 'Herrera', 'Segovia', 'Aramburu', 'Savarino'], hometowns: ['Caracas'] },
  { id: 'srb', name: 'Serbia', code: 'SRB', flag: '🇷🇸', confederation: 'UEFA', fifaRanking: 33, rankingPoints: 1514, youthRating: 80, firstNames: ['Dusan', 'Aleksandar', 'Sergej', 'Strahinja', 'Lazar', 'Andrija'], surnames: ['Vlahovic', 'Mitrovic', 'Milinkovic', 'Pavlovic', 'Samardzic', 'Maksimovic'], hometowns: ['Belgrade'] },
  { id: 'ukr', name: 'Ukraine', code: 'UKR', flag: '🇺🇦', confederation: 'UEFA', fifaRanking: 24, rankingPoints: 1568, youthRating: 80, firstNames: ['Mykhailo', 'Artem', 'Georgiy', 'Illya', 'Oleksandr', 'Viktor'], surnames: ['Mudryk', 'Dovbyk', 'Sudakov', 'Zabarnyi', 'Zinchenko', 'Tsygankov'], hometowns: ['Kyiv'] },
  { id: 'gre', name: 'Greece', code: 'GRE', flag: '🇬🇷', confederation: 'UEFA', fifaRanking: 39, rankingPoints: 1488, youthRating: 77, firstNames: ['Vangelis', 'Fotis', 'Konstantinos', 'Christos', 'Stefanos', 'Petros'], surnames: ['Pavlidis', 'Ioannidis', 'Tsimikas', 'Tzolis', 'Tzimas', 'Mandalos'], hometowns: ['Athens'] },
  { id: 'cze', name: 'Czechia', code: 'CZE', flag: '🇨🇿', confederation: 'UEFA', fifaRanking: 36, rankingPoints: 1502, youthRating: 77, firstNames: ['Patrik', 'Tomas', 'Adam', 'Martin', 'Pavel', 'Matej'], surnames: ['Schick', 'Soucek', 'Hlozek', 'Vitik', 'Sulc', 'Jurasek'], hometowns: ['Prague'] },
  { id: 'alg', name: 'Algeria', code: 'ALG', flag: '🇩🇿', confederation: 'CAF', fifaRanking: 37, rankingPoints: 1498, youthRating: 79, firstNames: ['Riyad', 'Ismael', 'Rayan', 'Amine', 'Mohamed', 'Houssem'], surnames: ['Mahrez', 'Bennacer', 'Ait-Nouri', 'Gouiri', 'Amoura', 'Aouar'], hometowns: ['Algiers'] },
  { id: 'tun', name: 'Tunisia', code: 'TUN', flag: '🇹🇳', confederation: 'CAF', fifaRanking: 47, rankingPoints: 1450, youthRating: 75, firstNames: ['Hannibal', 'Ellyes', 'Montassar', 'Elias', 'Youssef', 'Ali'], surnames: ['Mejbri', 'Skhiri', 'Talbi', 'Achouri', 'Msakni', 'Abdi'], hometowns: ['Tunis'] },
  { id: 'cmr', name: 'Cameroon', code: 'CMR', flag: '🇨🇲', confederation: 'CAF', fifaRanking: 49, rankingPoints: 1442, youthRating: 78, firstNames: ['Bryan', 'Andre', 'Carlos', 'Vincent', 'Andre-Frank', 'Jackson'], surnames: ['Mbeumo', 'Onana', 'Baleba', 'Aboubakar', 'Anguissa', 'Tchatchoua'], hometowns: ['Yaounde', 'Douala'] },
  { id: 'gha', name: 'Ghana', code: 'GHA', flag: '🇬🇭', confederation: 'CAF', fifaRanking: 58, rankingPoints: 1410, youthRating: 78, firstNames: ['Mohammed', 'Antoine', 'Ernest', 'Tariq', 'Jordan', 'Abdul'], surnames: ['Kudus', 'Semenyo', 'Nuamah', 'Lamptey', 'Ayew', 'Fatawu'], hometowns: ['Accra'] },
  { id: 'qat', name: 'Qatar', code: 'QAT', flag: '🇶🇦', confederation: 'AFC', fifaRanking: 46, rankingPoints: 1452, youthRating: 72, firstNames: ['Akram', 'Almoez', 'Hassan', 'Jassem', 'Mohammed', 'Ahmed'], surnames: ['Afif', 'Ali', 'Al-Haydos', 'Gaber', 'Waad', 'Fathi'], hometowns: ['Doha'] },
  { id: 'uzb', name: 'Uzbekistan', code: 'UZB', flag: '🇺🇿', confederation: 'AFC', fifaRanking: 54, rankingPoints: 1428, youthRating: 76, firstNames: ['Abdukodir', 'Eldor', 'Abbosbek', 'Jaloliddin', 'Otabek', 'Oston'], surnames: ['Khusanov', 'Shomurodov', 'Fayzullaev', 'Masharipov', 'Shukurov', 'Urunov'], hometowns: ['Tashkent'] },
  { id: 'pan', name: 'Panama', code: 'PAN', flag: '🇵🇦', confederation: 'CONCACAF', fifaRanking: 35, rankingPoints: 1506, youthRating: 71, firstNames: ['Adalberto', 'Michael', 'Jose', 'Ismael', 'Cesar', 'Anibal'], surnames: ['Carrasquilla', 'Murillo', 'Fajardo', 'Diaz', 'Blackman', 'Godoy'], hometowns: ['Panama City'] },
  { id: 'crc', name: 'Costa Rica', code: 'CRC', flag: '🇨🇷', confederation: 'CONCACAF', fifaRanking: 50, rankingPoints: 1438, youthRating: 73, firstNames: ['Manfred', 'Warren', 'Brandon', 'Josimar', 'Julio', 'Francisco'], surnames: ['Ugalde', 'Madrigal', 'Aguilera', 'Alcocer', 'Cascante', 'Calvo'], hometowns: ['San Jose'] },
  { id: 'jam', name: 'Jamaica', code: 'JAM', flag: '🇯🇲', confederation: 'CONCACAF', fifaRanking: 59, rankingPoints: 1405, youthRating: 74, firstNames: ['Leon', 'Michail', 'Demarai', 'Bobby', 'Ethan', 'Kaheim'], surnames: ['Bailey', 'Antonio', 'Gray', 'Decordova-Reid', 'Pinnock', 'Dixon'], hometowns: ['Kingston'] },
  // Additional AFC nations (strictly Asian Football Confederation members)
  { id: 'irq', name: 'Iraq', code: 'IRQ', flag: '🇮🇶', confederation: 'AFC', fifaRanking: 55, rankingPoints: 1427, youthRating: 72, firstNames: ['Aymen', 'Ali', 'Ibrahim', 'Zidane', 'Rebin', 'Hussein'], surnames: ['Hussein', 'Jasim', 'Bayesh', 'Iqbal', 'Sulaka', 'Al-Ammari'], hometowns: ['Baghdad', 'Basra'] },
  { id: 'jor', name: 'Jordan', code: 'JOR', flag: '🇯🇴', confederation: 'AFC', fifaRanking: 64, rankingPoints: 1384, youthRating: 70, firstNames: ['Mousa', 'Yazan', 'Ali', 'Noor', 'Ehsan', 'Mahmoud'], surnames: ['Al-Tamari', 'Al-Naimat', 'Olwan', 'Al-Rawabdeh', 'Haddad', 'Al-Mardi'], hometowns: ['Amman'] },
  { id: 'uae', name: 'United Arab Emirates', code: 'UAE', flag: '🇦🇪', confederation: 'AFC', fifaRanking: 68, rankingPoints: 1368, youthRating: 70, firstNames: ['Ali', 'Fabio', 'Caio', 'Harib', 'Khalifa', 'Yahya'], surnames: ['Mabkhout', 'Lima', 'Canedo', 'Abdalla', 'Al-Hammadi', 'Al-Ghassani'], hometowns: ['Abu Dhabi', 'Dubai'] },
  { id: 'omn', name: 'Oman', code: 'OMN', flag: '🇴🇲', confederation: 'AFC', fifaRanking: 76, rankingPoints: 1318, youthRating: 66, firstNames: ['Salaah', 'Muhsen', 'Jameel', 'Harib', 'Ahmed', 'Issam'], surnames: ['Al-Yahyaei', 'Al-Ghassani', 'Al-Yahmadi', 'Al-Saadi', 'Al-Khamisi', 'Al-Sabhi'], hometowns: ['Muscat'] },
  { id: 'bhr', name: 'Bahrain', code: 'BHR', flag: '🇧🇭', confederation: 'AFC', fifaRanking: 79, rankingPoints: 1304, youthRating: 65, firstNames: ['Mohamed', 'Ali', 'Kamil', 'Mahdi', 'Sayed', 'Ebrahim'], surnames: ['Marhoon', 'Madan', 'Al-Aswad', 'Abduljabbar', 'Baqer', 'Lutfalla'], hometowns: ['Manama'] },
  { id: 'chn', name: 'China', code: 'CHN', flag: '🇨🇳', confederation: 'AFC', fifaRanking: 87, rankingPoints: 1270, youthRating: 68, firstNames: ['Wu', 'Zhang', 'Wei', 'Wang', 'Zhu', 'Jiang'], surnames: ['Lei', 'Yuning', 'Shihao', 'Dalei', 'Chenjie', 'Guangtai'], hometowns: ['Shanghai', 'Beijing', 'Guangzhou'] },
  { id: 'tha', name: 'Thailand', code: 'THA', flag: '🇹🇭', confederation: 'AFC', fifaRanking: 96, rankingPoints: 1234, youthRating: 67, firstNames: ['Chanathip', 'Supachai', 'Supachok', 'Suphanat', 'Theerathon', 'Sarach'], surnames: ['Songkrasin', 'Chaided', 'Sarachat', 'Mueanta', 'Bunmathan', 'Yooyen'], hometowns: ['Bangkok', 'Chiang Mai'] },
  { id: 'vie', name: 'Vietnam', code: 'VIE', flag: '🇻🇳', confederation: 'AFC', fifaRanking: 109, rankingPoints: 1188, youthRating: 68, firstNames: ['Quang Hai', 'Tien Linh', 'Hoang Duc', 'Tuan Hai', 'Van Lam', 'Duy Manh'], surnames: ['Nguyen', 'Tran', 'Le', 'Pham', 'Do', 'Bui'], hometowns: ['Hanoi', 'Ho Chi Minh City'] },
  { id: 'idn', name: 'Indonesia', code: 'IDN', flag: '🇮🇩', confederation: 'AFC', fifaRanking: 118, rankingPoints: 1152, youthRating: 68, firstNames: ['Marselino', 'Thom', 'Jay', 'Ragnar', 'Rafael', 'Maarten'], surnames: ['Ferdinan', 'Haye', 'Idzes', 'Oratmangoen', 'Struick', 'Paes'], hometowns: ['Jakarta', 'Surabaya'] },
  // Additional CONCACAF nations (North, Central America & Caribbean only)
  { id: 'hon', name: 'Honduras', code: 'HON', flag: '🇭🇳', confederation: 'CONCACAF', fifaRanking: 73, rankingPoints: 1335, youthRating: 67, firstNames: ['Luis', 'Antony', 'Rigoberto', 'Denil', 'Kervin', 'Edwin'], surnames: ['Palma', 'Lozano', 'Rivas', 'Maldonado', 'Arriaga', 'Rodriguez'], hometowns: ['Tegucigalpa', 'San Pedro Sula'] },
  { id: 'slv', name: 'El Salvador', code: 'SLV', flag: '🇸🇻', confederation: 'CONCACAF', fifaRanking: 81, rankingPoints: 1298, youthRating: 64, firstNames: ['Bryan', 'Brayan', 'Jairo', 'Darwin', 'Alex', 'Nelson'], surnames: ['Gil', 'Tamacas', 'Henriquez', 'Ceren', 'Roldan', 'Bonilla'], hometowns: ['San Salvador'] },
  { id: 'gtm', name: 'Guatemala', code: 'GTM', flag: '🇬🇹', confederation: 'CONCACAF', fifaRanking: 99, rankingPoints: 1222, youthRating: 63, firstNames: ['Nathaniel', 'Rubio', 'Oscar', 'Aaron', 'Nicholas', 'Rodrigo'], surnames: ['Mendez-Laing', 'Rubin', 'Santis', 'Herrera', 'Hagen', 'Saravia'], hometowns: ['Guatemala City'] },
  { id: 'tri', name: 'Trinidad and Tobago', code: 'TRI', flag: '🇹🇹', confederation: 'CONCACAF', fifaRanking: 102, rankingPoints: 1208, youthRating: 64, firstNames: ['Levi', 'Ajani', 'Andre', 'Kevin', 'Ryan', 'Noah'], surnames: ['Garcia', 'Fortune', 'Rampersad', 'Molino', 'Telfer', 'Powder'], hometowns: ['Port of Spain'] },
  { id: 'hti', name: 'Haiti', code: 'HAI', flag: '🇭🇹', confederation: 'CONCACAF', fifaRanking: 83, rankingPoints: 1288, youthRating: 65, firstNames: ['Duckens', 'Frantzdy', 'Derrick', 'Ricardo', 'Jean-Ricner', 'Carl'], surnames: ['Nazon', 'Pierrot', 'Etienne', 'Ade', 'Bellegarde', 'Arcus'], hometowns: ['Port-au-Prince'] },
  { id: 'cuw', name: 'Curaçao', code: 'CUW', flag: '🇨🇼', confederation: 'CONCACAF', fifaRanking: 89, rankingPoints: 1260, youthRating: 65, firstNames: ['Leandro', 'Juninho', 'Kenji', 'Cuco', 'Eloy', 'Jarchinio'], surnames: ['Bacuna', 'Gorre', 'Martina', 'Room', 'Antonia', 'Locadia'], hometowns: ['Willemstad'] },
  // Additional OFC nations (Oceania Football Confederation only)
  { id: 'fij', name: 'Fiji', code: 'FIJ', flag: '🇫🇯', confederation: 'OFC', fifaRanking: 148, rankingPoints: 1052, youthRating: 58, firstNames: ['Roy', 'Setareki', 'Tevita', 'Rusiate', 'Merrill', 'Nabil'], surnames: ['Krishna', 'Hughes', 'Waranaivalu', 'Matarerega', 'Nand', 'Begg'], hometowns: ['Suva'] },
  { id: 'tah', name: 'Tahiti', code: 'TAH', flag: '🇵🇫', confederation: 'OFC', fifaRanking: 156, rankingPoints: 1024, youthRating: 57, firstNames: ['Teaonui', 'Roonui', 'Alvin', 'Eddy', 'Benoit', 'Matatia'], surnames: ['Tehau', 'Tinirauarii', 'Kaspard', 'Mathon', 'Paama', 'Vallar'], hometowns: ['Papeete'] },
  { id: 'png', name: 'Papua New Guinea', code: 'PNG', flag: '🇵🇬', confederation: 'OFC', fifaRanking: 168, rankingPoints: 985, youthRating: 55, firstNames: ['Tommy', 'Raymond', 'Alwin', 'Ati', 'Daniel', 'Emmanuel'], surnames: ['Semmy', 'Gunemba', 'Komolong', 'Kepa', 'Joe', 'Simon'], hometowns: ['Port Moresby'] },
  { id: 'sol', name: 'Solomon Islands', code: 'SOL', flag: '🇸🇧', confederation: 'OFC', fifaRanking: 144, rankingPoints: 1068, youthRating: 58, firstNames: ['Raphael', 'Micah', 'Joses', 'Atkin', 'Bobby', 'Alvin'], surnames: ['Lea\'i', 'Lea\'alafa', 'Nawo', 'Kaua', 'Leslie', 'Hou'], hometowns: ['Honiara'] },
];

export const ALL_COUNTRIES: Country[] = [...COUNTRY_SEEDS, ...EXTRA_COUNTRIES];

export const LEAGUE_SEEDS: LeagueSeed[] = [
  // ENGLAND
  {
    id: 'eng_pl', name: 'Premier League', countryId: 'eng', tier: 1, isYouth: false, reputation: 96, clubCount: 20,
    rules: DEFAULT_RULES(0, 0, 3, 7),
    cityPool: ['London', 'Manchester', 'Liverpool', 'Birmingham', 'Leeds', 'Newcastle', 'Brighton', 'Nottingham'],
    suffixPool: ['FC', 'United', 'City', 'Albion', 'Wanderers'],
    realClubs: [
      { name: 'Arsenal', shortName: 'ARS', rep: 93, stadium: 'Emirates Stadium', capacity: 60704, primary: '#EF0107', secondary: '#FFFFFF' },
      { name: 'Manchester City', shortName: 'MCI', rep: 95, stadium: 'Etihad Stadium', capacity: 53400, primary: '#6CABDD', secondary: '#1C2C5B' },
      { name: 'Liverpool', shortName: 'LIV', rep: 94, stadium: 'Anfield', capacity: 61276, primary: '#C8102E', secondary: '#F6EB61' },
      { name: 'Chelsea', shortName: 'CHE', rep: 90, stadium: 'Stamford Bridge', capacity: 40343, primary: '#034694', secondary: '#FFFFFF' },
      { name: 'Manchester United', shortName: 'MUN', rep: 91, stadium: 'Old Trafford', capacity: 74310, primary: '#DA291C', secondary: '#FBE122' },
      { name: 'Tottenham Hotspur', shortName: 'TOT', rep: 88, stadium: 'Tottenham Hotspur Stadium', capacity: 62850, primary: '#132257', secondary: '#FFFFFF' },
      { name: 'Newcastle United', shortName: 'NEW', rep: 86, stadium: 'St James\' Park', capacity: 52305, primary: '#241F20', secondary: '#FFFFFF' },
      { name: 'Aston Villa', shortName: 'AVL', rep: 86, stadium: 'Villa Park', capacity: 42657, primary: '#670E36', secondary: '#95BFE5' },
      { name: 'Brighton & Hove Albion', shortName: 'BHA', rep: 82, stadium: 'Amex Stadium', capacity: 31876, primary: '#0057B8', secondary: '#FFFFFF' },
      { name: 'West Ham United', shortName: 'WHU', rep: 82, stadium: 'London Stadium', capacity: 62500, primary: '#7A263A', secondary: '#1BB1E7' },
      { name: 'Nottingham Forest', shortName: 'NFO', rep: 81, stadium: 'City Ground', capacity: 30404, primary: '#DD0000', secondary: '#FFFFFF' },
      { name: 'Fulham', shortName: 'FUL', rep: 79, stadium: 'Craven Cottage', capacity: 24500, primary: '#FFFFFF', secondary: '#000000' },
      { name: 'Brentford', shortName: 'BRE', rep: 79, stadium: 'Gtech Community Stadium', capacity: 17250, primary: '#E30613', secondary: '#FFFFFF' },
      { name: 'Crystal Palace', shortName: 'CRY', rep: 79, stadium: 'Selhurst Park', capacity: 25486, primary: '#1B458F', secondary: '#C4122E' },
      { name: 'Bournemouth', shortName: 'BOU', rep: 79, stadium: 'Vitality Stadium', capacity: 11307, primary: '#DA291C', secondary: '#000000' },
      { name: 'Everton', shortName: 'EVE', rep: 80, stadium: 'Everton Stadium', capacity: 52888, primary: '#003399', secondary: '#FFFFFF' },
      { name: 'Wolverhampton Wanderers', shortName: 'WOL', rep: 78, stadium: 'Molineux', capacity: 31750, primary: '#FDB913', secondary: '#231F20' },
      { name: 'Leicester City', shortName: 'LEI', rep: 78, stadium: 'King Power Stadium', capacity: 32262, primary: '#003090', secondary: '#FDBE11' },
      { name: 'Ipswich Town', shortName: 'IPS', rep: 75, stadium: 'Portman Road', capacity: 29673, primary: '#3A64A3', secondary: '#FFFFFF' },
      { name: 'Southampton', shortName: 'SOU', rep: 76, stadium: 'St Mary\'s Stadium', capacity: 32384, primary: '#D71920', secondary: '#FFFFFF' },
    ],
  },
  {
    id: 'eng_championship', name: 'EFL Championship', countryId: 'eng', tier: 2, isYouth: false, reputation: 79, clubCount: 16,
    rules: DEFAULT_RULES(2, 4, 3, 0),
    cityPool: ['Leeds', 'Sheffield', 'Burnley', 'Sunderland', 'Middlesbrough', 'Norwich', 'Coventry', 'Watford', 'Bristol', 'Derby', 'Preston', 'Stoke', 'Hull', 'Cardiff', 'Swansea', 'Millwall'],
    suffixPool: ['United', 'City', 'Town', 'FC', 'Rovers'],
    realClubs: [
      { name: 'Leeds United', shortName: 'LEE', rep: 77, stadium: 'Elland Road', capacity: 37608, primary: '#FFFFFF', secondary: '#1D428A' },
      { name: 'Burnley', shortName: 'BUR', rep: 76, stadium: 'Turf Moor', capacity: 21944, primary: '#6C1D45', secondary: '#99D6EA' },
      { name: 'Sheffield United', shortName: 'SHU', rep: 76, stadium: 'Bramall Lane', capacity: 32050, primary: '#EE2737', secondary: '#FFFFFF' },
      { name: 'Sunderland', shortName: 'SUN', rep: 75, stadium: 'Stadium of Light', capacity: 49000, primary: '#EB172B', secondary: '#FFFFFF' },
      { name: 'Middlesbrough', shortName: 'MID', rep: 74, stadium: 'Riverside Stadium', capacity: 34742, primary: '#E11B22', secondary: '#FFFFFF' },
      { name: 'Norwich City', shortName: 'NOR', rep: 74, stadium: 'Carrow Road', capacity: 27359, primary: '#00A650', secondary: '#FFF200' },
      { name: 'Coventry City', shortName: 'COV', rep: 73, stadium: 'CBS Arena', capacity: 32609, primary: '#27A9E1', secondary: '#FFFFFF' },
      { name: 'West Bromwich Albion', shortName: 'WBA', rep: 74, stadium: 'The Hawthorns', capacity: 26688, primary: '#122F67', secondary: '#FFFFFF' },
    ],
  },
  {
    id: 'eng_l1', name: 'EFL League One', countryId: 'eng', tier: 3, isYouth: false, reputation: 66, clubCount: 14,
    rules: DEFAULT_RULES(2, 4, 3, 0),
    cityPool: ['Birmingham', 'Wrexham', 'Huddersfield', 'Bolton', 'Reading', 'Charlton', 'Blackpool', 'Barnsley', 'Peterborough', 'Wigan', 'Lincoln', 'Exeter', 'Stockport', 'Wycombe'],
    suffixPool: ['Town', 'City', 'Wanderers', 'Athletic', 'FC'],
    realClubs: [
      { name: 'Birmingham City', shortName: 'BIR', rep: 71, stadium: 'St Andrew\'s', capacity: 29409, primary: '#0000FF', secondary: '#FFFFFF' },
      { name: 'Wrexham', shortName: 'WRX', rep: 69, stadium: 'Racecourse Ground', capacity: 12600, primary: '#E4002B', secondary: '#FFFFFF' },
      { name: 'Bolton Wanderers', shortName: 'BOL', rep: 68, stadium: 'Toughsheet Stadium', capacity: 28723, primary: '#263C7E', secondary: '#FFFFFF' },
      { name: 'Huddersfield Town', shortName: 'HUD', rep: 68, stadium: 'Kirklees Stadium', capacity: 24121, primary: '#0E63AD', secondary: '#FFFFFF' },
    ],
  },
  {
    id: 'eng_l2', name: 'EFL League Two', countryId: 'eng', tier: 4, isYouth: false, reputation: 56, clubCount: 12,
    rules: DEFAULT_RULES(3, 4, 2, 0),
    cityPool: ['Bradford', 'Notts', 'Port Vale', 'Walsall', 'Doncaster', 'Gillingham', 'Carlisle', 'Swindon', 'Grimsby', 'Crewe', 'Colchester', 'Salford'],
    suffixPool: ['City', 'County', 'Town', 'FC', 'United'],
    realClubs: [],
  },
  {
    id: 'eng_nl', name: 'National League', countryId: 'eng', tier: 5, isYouth: false, reputation: 48, clubCount: 12,
    rules: DEFAULT_RULES(1, 4, 2, 0),
    cityPool: ['York', 'Oldham', 'Southend', 'Rochdale', 'Barnet', 'Forest Green', 'Hartlepool', 'Dagenham', 'Aldershot', 'Yeovil', 'Halifax', 'Woking'],
    suffixPool: ['FC', 'United', 'Town', 'Athletic'],
    realClubs: [],
  },
  {
    id: 'eng_pl2', name: 'Premier League 2 (U21)', countryId: 'eng', tier: 9, isYouth: true, youthLevel: 'U21', reputation: 68, clubCount: 12,
    rules: DEFAULT_RULES(0, 0, 0, 0),
    cityPool: ['Arsenal U21', 'Man City U21', 'Liverpool U21', 'Chelsea U21', 'Man Utd U21', 'Tottenham U21', 'Brighton U21', 'West Ham U21', 'Aston Villa U21', 'Newcastle U21', 'Crystal Palace U21', 'Fulham U21'],
    suffixPool: [''],
    realClubs: [],
  },
  {
    id: 'eng_u18', name: 'U18 Premier League', countryId: 'eng', tier: 9, isYouth: true, youthLevel: 'U18', reputation: 58, clubCount: 12,
    rules: DEFAULT_RULES(0, 0, 0, 0),
    cityPool: ['Arsenal U18', 'Man City U18', 'Liverpool U18', 'Chelsea U18', 'Man Utd U18', 'Tottenham U18', 'Brighton U18', 'Leeds U18', 'Aston Villa U18', 'Southampton U18', 'Everton U18', 'Fulham U18'],
    suffixPool: [''],
    realClubs: [],
  },

  // SPAIN
  {
    id: 'esp_laliga', name: 'La Liga', countryId: 'esp', tier: 1, isYouth: false, reputation: 94, clubCount: 20,
    rules: DEFAULT_RULES(0, 0, 3, 7),
    cityPool: ['Madrid', 'Barcelona', 'Seville', 'Valencia', 'Bilbao', 'Villarreal', 'Getafe', 'Vigo', 'Girona', 'Pamplona', 'Palma', 'Granada'],
    suffixPool: ['CF', 'FC', 'UD', 'Real'],
    realClubs: [
      { name: 'Real Madrid', shortName: 'RMA', rep: 97, stadium: 'Santiago Bernabeu', capacity: 85000, primary: '#FFFFFF', secondary: '#FEBE10' },
      { name: 'FC Barcelona', shortName: 'BAR', rep: 95, stadium: 'Camp Nou', capacity: 99354, primary: '#004D98', secondary: '#A50044' },
      { name: 'Atletico Madrid', shortName: 'ATM', rep: 91, stadium: 'Metropolitano', capacity: 70460, primary: '#CB3524', secondary: '#272E61' },
      { name: 'Athletic Club', shortName: 'ATH', rep: 85, stadium: 'San Mames', capacity: 53289, primary: '#EE2523', secondary: '#FFFFFF' },
      { name: 'Real Sociedad', shortName: 'RSO', rep: 84, stadium: 'Anoeta', capacity: 39313, primary: '#0067B1', secondary: '#FFFFFF' },
      { name: 'Villarreal', shortName: 'VIL', rep: 84, stadium: 'La Ceramica', capacity: 23008, primary: '#FFE667', secondary: '#005187' },
      { name: 'Real Betis', shortName: 'BET', rep: 83, stadium: 'Benito Villamarin', capacity: 60721, primary: '#0BB363', secondary: '#FFFFFF' },
      { name: 'Sevilla FC', shortName: 'SEV', rep: 82, stadium: 'Ramon Sanchez-Pizjuan', capacity: 43883, primary: '#FFFFFF', secondary: '#D40026' },
      { name: 'Girona FC', shortName: 'GIR', rep: 81, stadium: 'Montilivi', capacity: 14624, primary: '#CD2534', secondary: '#FFFFFF' },
      { name: 'Valencia CF', shortName: 'VAL', rep: 80, stadium: 'Mestalla', capacity: 49430, primary: '#FFFFFF', secondary: '#EE3524' },
    ],
  },
  {
    id: 'esp_segunda', name: 'Segunda División', countryId: 'esp', tier: 2, isYouth: false, reputation: 76, clubCount: 14,
    rules: DEFAULT_RULES(2, 4, 4, 0),
    cityPool: ['Zaragoza', 'Oviedo', 'Gijon', 'Levante', 'Elche', 'Eibar', 'Cadiz', 'Almeria', 'Tenerife', 'Malaga', 'Deportivo', 'Racing', 'Burgos', 'Huesca'],
    suffixPool: ['CF', 'SD', 'CD', 'Real'],
    realClubs: [
      { name: 'Real Zaragoza', shortName: 'ZAR', rep: 73, stadium: 'La Romareda', capacity: 33608, primary: '#005BA9', secondary: '#FFFFFF' },
      { name: 'Deportivo La Coruna', shortName: 'DEP', rep: 73, stadium: 'Riazor', capacity: 32660, primary: '#00529F', secondary: '#FFFFFF' },
    ],
  },
  {
    id: 'esp_rfef1', name: 'Primera Federación', countryId: 'esp', tier: 3, isYouth: false, reputation: 64, clubCount: 12,
    rules: DEFAULT_RULES(2, 4, 3, 0),
    cityPool: ['Murcia', 'Recreativo', 'Ibiza', 'Hercules', 'Sabadell', 'Gimnastic', 'Lugo', 'Ponferradina', 'Alcorcon', 'Fuenlabrada', 'Marbella', 'Ceuta'],
    suffixPool: ['CF', 'CD', 'UD'],
    realClubs: [],
  },
  {
    id: 'esp_juvenil', name: 'División de Honor Juvenil', countryId: 'esp', tier: 9, isYouth: true, youthLevel: 'U19', reputation: 62, clubCount: 12,
    rules: DEFAULT_RULES(0, 0, 0, 0),
    cityPool: ['Real Madrid Juv', 'Barcelona Juv', 'Atletico Juv', 'Athletic Juv', 'Betis Juv', 'Sevilla Juv', 'Valencia Juv', 'Villarreal Juv', 'Sociedad Juv', 'Celta Juv', 'Malaga Juv', 'Espanyol Juv'],
    suffixPool: [''],
    realClubs: [],
  },

  // GERMANY
  {
    id: 'ger_bl', name: 'Bundesliga', countryId: 'ger', tier: 1, isYouth: false, reputation: 93, clubCount: 18,
    rules: DEFAULT_RULES(0, 0, 2, 6),
    cityPool: ['Munich', 'Dortmund', 'Leipzig', 'Leverkusen', 'Frankfurt', 'Stuttgart', 'Freiburg', 'Wolfsburg', 'Bremen', 'Mainz', 'Augsburg', 'Bochum'],
    suffixPool: ['FC', 'SV', 'VfL', 'SC'],
    realClubs: [
      { name: 'Bayern Munich', shortName: 'FCB', rep: 95, stadium: 'Allianz Arena', capacity: 75024, primary: '#DC052D', secondary: '#FFFFFF' },
      { name: 'Bayer Leverkusen', shortName: 'B04', rep: 90, stadium: 'BayArena', capacity: 30210, primary: '#E32221', secondary: '#000000' },
      { name: 'Borussia Dortmund', shortName: 'BVB', rep: 90, stadium: 'Signal Iduna Park', capacity: 81365, primary: '#FDE100', secondary: '#000000' },
      { name: 'RB Leipzig', shortName: 'RBL', rep: 87, stadium: 'Red Bull Arena', capacity: 47069, primary: '#DD0741', secondary: '#FFFFFF' },
      { name: 'VfB Stuttgart', shortName: 'VFB', rep: 84, stadium: 'MHP Arena', capacity: 60058, primary: '#E32219', secondary: '#FFFFFF' },
      { name: 'Eintracht Frankfurt', shortName: 'SGE', rep: 84, stadium: 'Deutsche Bank Park', capacity: 58000, primary: '#E1000F', secondary: '#000000' },
      { name: 'SC Freiburg', shortName: 'SCF', rep: 81, stadium: 'Europa-Park Stadion', capacity: 34700, primary: '#000000', secondary: '#E30613' },
      { name: 'VfL Wolfsburg', shortName: 'WOB', rep: 80, stadium: 'Volkswagen Arena', capacity: 28917, primary: '#65B32E', secondary: '#FFFFFF' },
    ],
  },
  {
    id: 'ger_bl2', name: '2. Bundesliga', countryId: 'ger', tier: 2, isYouth: false, reputation: 77, clubCount: 14,
    rules: DEFAULT_RULES(2, 1, 2, 0),
    cityPool: ['Hamburg', 'Schalke', 'Cologne', 'Hertha', 'Kaiserslautern', 'Hannover', 'Nurnberg', 'Karlsruhe', 'Dusseldorf', 'Paderborn', 'Magdeburg', 'Darmstadt', 'Furth', 'Elversberg'],
    suffixPool: ['SV', 'FC', 'SC'],
    realClubs: [
      { name: 'Hamburger SV', shortName: 'HSV', rep: 76, stadium: 'Volksparkstadion', capacity: 57000, primary: '#005CA9', secondary: '#FFFFFF' },
      { name: 'Schalke 04', shortName: 'S04', rep: 75, stadium: 'Veltins-Arena', capacity: 62271, primary: '#004D9D', secondary: '#FFFFFF' },
      { name: '1. FC Koln', shortName: 'KOE', rep: 76, stadium: 'RheinEnergieStadion', capacity: 50000, primary: '#ED1C24', secondary: '#FFFFFF' },
    ],
  },
  {
    id: 'ger_l3', name: '3. Liga', countryId: 'ger', tier: 3, isYouth: false, reputation: 65, clubCount: 12,
    rules: DEFAULT_RULES(2, 1, 3, 0),
    cityPool: ['Dresden', 'Bielefeld', '1860 Munich', 'Rostock', 'Saarbrucken', 'Cottbus', 'Ingolstadt', 'Aue', 'Essen', 'Osnabruck', 'Aachen', 'Sandhausen'],
    suffixPool: ['SC', 'FC', 'Dynamo'],
    realClubs: [],
  },
  {
    id: 'ger_u19', name: 'U19 DFB-Nachwuchsliga', countryId: 'ger', tier: 9, isYouth: true, youthLevel: 'U19', reputation: 60, clubCount: 12,
    rules: DEFAULT_RULES(0, 0, 0, 0),
    cityPool: ['Bayern U19', 'Dortmund U19', 'Leverkusen U19', 'Leipzig U19', 'Stuttgart U19', 'Schalke U19', 'Frankfurt U19', 'Freiburg U19', 'Koln U19', 'Hertha U19', 'Hoffenheim U19', 'Mainz U19'],
    suffixPool: [''],
    realClubs: [],
  },

  // ITALY
  {
    id: 'ita_seriea', name: 'Serie A', countryId: 'ita', tier: 1, isYouth: false, reputation: 93, clubCount: 20,
    rules: DEFAULT_RULES(0, 0, 3, 7),
    cityPool: ['Milan', 'Turin', 'Rome', 'Naples', 'Florence', 'Bergamo', 'Bologna', 'Genoa', 'Udine', 'Verona', 'Parma', 'Cagliari'],
    suffixPool: ['FC', 'AC', 'AS', 'US'],
    realClubs: [
      { name: 'Inter Milan', shortName: 'INT', rep: 94, stadium: 'San Siro', capacity: 75817, primary: '#010E80', secondary: '#000000' },
      { name: 'AC Milan', shortName: 'MIL', rep: 91, stadium: 'San Siro', capacity: 75817, primary: '#FB090B', secondary: '#000000' },
      { name: 'Juventus', shortName: 'JUV', rep: 91, stadium: 'Allianz Stadium', capacity: 41507, primary: '#FFFFFF', secondary: '#000000' },
      { name: 'Napoli', shortName: 'NAP', rep: 89, stadium: 'Stadio Diego Armando Maradona', capacity: 54726, primary: '#0082CA', secondary: '#FFFFFF' },
      { name: 'Atalanta', shortName: 'ATA', rep: 87, stadium: 'Gewiss Stadium', capacity: 24950, primary: '#1E71B8', secondary: '#000000' },
      { name: 'AS Roma', shortName: 'ROM', rep: 85, stadium: 'Stadio Olimpico', capacity: 70634, primary: '#8E1F2F', secondary: '#F0BC42' },
      { name: 'Lazio', shortName: 'LAZ', rep: 84, stadium: 'Stadio Olimpico', capacity: 70634, primary: '#87D8F7', secondary: '#FFFFFF' },
      { name: 'Fiorentina', shortName: 'FIO', rep: 82, stadium: 'Artemio Franchi', capacity: 43147, primary: '#482E92', secondary: '#FFFFFF' },
      { name: 'Bologna', shortName: 'BOL', rep: 82, stadium: 'Renato Dall\'Ara', capacity: 38279, primary: '#1A2F48', secondary: '#A21C26' },
    ],
  },
  {
    id: 'ita_serieb', name: 'Serie B', countryId: 'ita', tier: 2, isYouth: false, reputation: 74, clubCount: 12,
    rules: DEFAULT_RULES(2, 1, 3, 0),
    cityPool: ['Palermo', 'Sampdoria', 'Sassuolo', 'Pisa', 'Cremonese', 'Bari', 'Brescia', 'Modena', 'Spezia', 'Salernitana', 'Frosinone', 'Cesena'],
    suffixPool: ['FC', 'US', 'SS'],
    realClubs: [],
  },
  {
    id: 'ita_seriec', name: 'Serie C', countryId: 'ita', tier: 3, isYouth: false, reputation: 62, clubCount: 12,
    rules: DEFAULT_RULES(1, 3, 2, 0),
    cityPool: ['Catania', 'Padova', 'Vicenza', 'Triestina', 'Benevento', 'Avellino', 'Pescara', 'Perugia', 'Ternana', 'SPAL', 'Ascoli', 'Foggia'],
    suffixPool: ['Calcio', 'FC'],
    realClubs: [],
  },
  {
    id: 'ita_primavera', name: 'Campionato Primavera 1', countryId: 'ita', tier: 9, isYouth: true, youthLevel: 'U19', reputation: 60, clubCount: 12,
    rules: DEFAULT_RULES(0, 0, 0, 0),
    cityPool: ['Inter Primavera', 'Milan Primavera', 'Juventus Primavera', 'Roma Primavera', 'Atalanta Primavera', 'Fiorentina Primavera', 'Lazio Primavera', 'Torino Primavera', 'Napoli Primavera', 'Bologna Primavera', 'Sassuolo Primavera', 'Genoa Primavera'],
    suffixPool: [''],
    realClubs: [],
  },

  // FRANCE
  {
    id: 'fra_l1', name: 'Ligue 1', countryId: 'fra', tier: 1, isYouth: false, reputation: 90, clubCount: 18,
    rules: DEFAULT_RULES(0, 0, 2, 6),
    cityPool: ['Paris', 'Marseille', 'Lyon', 'Monaco', 'Lille', 'Nice', 'Lens', 'Rennes', 'Brest', 'Strasbourg', 'Toulouse', 'Nantes'],
    suffixPool: ['FC', 'OGC', 'AS', 'RC'],
    realClubs: [
      { name: 'Paris Saint-Germain', shortName: 'PSG', rep: 94, stadium: 'Parc des Princes', capacity: 47929, primary: '#004170', secondary: '#DA291C' },
      { name: 'Olympique de Marseille', shortName: 'OM', rep: 86, stadium: 'Orange Velodrome', capacity: 67394, primary: '#2FAEE0', secondary: '#FFFFFF' },
      { name: 'AS Monaco', shortName: 'ASM', rep: 85, stadium: 'Stade Louis II', capacity: 18523, primary: '#E71B24', secondary: '#FFFFFF' },
      { name: 'Lille OSC', shortName: 'LIL', rep: 84, stadium: 'Pierre-Mauroy', capacity: 50186, primary: '#E01E13', secondary: '#1B2440' },
      { name: 'Olympique Lyonnais', shortName: 'OL', rep: 84, stadium: 'Groupama Stadium', capacity: 59186, primary: '#004694', secondary: '#DA291C' },
      { name: 'OGC Nice', shortName: 'NIC', rep: 81, stadium: 'Allianz Riviera', capacity: 36178, primary: '#CC0000', secondary: '#000000' },
      { name: 'RC Lens', shortName: 'RCL', rep: 81, stadium: 'Bollaert-Delelis', capacity: 38223, primary: '#EC1C24', secondary: '#FFED00' },
    ],
  },
  {
    id: 'fra_l2', name: 'Ligue 2', countryId: 'fra', tier: 2, isYouth: false, reputation: 72, clubCount: 12,
    rules: DEFAULT_RULES(2, 1, 2, 0),
    cityPool: ['Paris FC', 'Metz', 'Lorient', 'Bordeaux', 'Caen', 'Guingamp', 'Bastia', 'Grenoble', 'Amiens', 'Troyes', 'Ajaccio', 'Dunkerque'],
    suffixPool: ['FC', 'SC', 'AC'],
    realClubs: [],
  },
  {
    id: 'fra_nat', name: 'Championnat National', countryId: 'fra', tier: 3, isYouth: false, reputation: 59, clubCount: 12,
    rules: DEFAULT_RULES(2, 1, 3, 0),
    cityPool: ['Sochaux', 'Nancy', 'Valenciennes', 'Le Mans', 'Orleans', 'Dijon', 'Nimes', 'Chateauroux', 'Quevilly', 'Versailles', 'Boulogne', 'Concarneau'],
    suffixPool: ['FC', 'AS'],
    realClubs: [],
  },

  // PORTUGAL
  {
    id: 'por_pl', name: 'Primeira Liga', countryId: 'por', tier: 1, isYouth: false, reputation: 86, clubCount: 18,
    rules: DEFAULT_RULES(0, 0, 2, 5),
    cityPool: ['Lisbon', 'Porto', 'Braga', 'Guimaraes', 'Famalicao', 'Coimbra', 'Faro', 'Madeira'],
    suffixPool: ['FC', 'SC', 'CF'],
    realClubs: [
      { name: 'Benfica', shortName: 'SLB', rep: 89, stadium: 'Estadio da Luz', capacity: 64642, primary: '#E30613', secondary: '#FFFFFF' },
      { name: 'Sporting CP', shortName: 'SCP', rep: 89, stadium: 'Jose Alvalade', capacity: 50095, primary: '#008057', secondary: '#FFFFFF' },
      { name: 'FC Porto', shortName: 'FCP', rep: 88, stadium: 'Estadio do Dragao', capacity: 50033, primary: '#00428C', secondary: '#FFFFFF' },
      { name: 'SC Braga', shortName: 'SCB', rep: 82, stadium: 'Estadio Municipal', capacity: 30286, primary: '#D71920', secondary: '#FFFFFF' },
      { name: 'Vitoria Guimaraes', shortName: 'VSC', rep: 78, stadium: 'D. Afonso Henriques', capacity: 30000, primary: '#FFFFFF', secondary: '#000000' },
    ],
  },
  {
    id: 'por_l2', name: 'Liga Portugal 2', countryId: 'por', tier: 2, isYouth: false, reputation: 68, clubCount: 12,
    rules: DEFAULT_RULES(2, 1, 2, 0),
    cityPool: ['Pacos Ferreira', 'Maritimo', 'Chaves', 'Vizela', 'Tondela', 'Academico Viseu', 'Portimonense', 'Penafiel', 'Feirense', 'Leixoes', 'Mafra', 'Torreense'],
    suffixPool: ['FC', 'CD'],
    realClubs: [],
  },
  {
    id: 'por_l3', name: 'Liga 3', countryId: 'por', tier: 3, isYouth: false, reputation: 56, clubCount: 10,
    rules: DEFAULT_RULES(2, 0, 2, 0),
    cityPool: ['Academica', 'Belenenses', 'Varzim', 'Trofense', 'Sanjoanense', 'Covilha', 'Fafe', 'Amarante', 'Caldas', 'Santarem'],
    suffixPool: ['FC', 'CF'],
    realClubs: [],
  },

  // NETHERLANDS
  {
    id: 'ned_ere', name: 'Eredivisie', countryId: 'ned', tier: 1, isYouth: false, reputation: 85, clubCount: 18,
    rules: DEFAULT_RULES(0, 0, 2, 5),
    cityPool: ['Amsterdam', 'Rotterdam', 'Eindhoven', 'Alkmaar', 'Enschede', 'Utrecht', 'Heerenveen', 'Groningen'],
    suffixPool: ['FC', 'SC', 'VV'],
    realClubs: [
      { name: 'PSV Eindhoven', shortName: 'PSV', rep: 87, stadium: 'Philips Stadion', capacity: 35000, primary: '#E30613', secondary: '#FFFFFF' },
      { name: 'Feyenoord', shortName: 'FEY', rep: 86, stadium: 'De Kuip', capacity: 47500, primary: '#EE1C25', secondary: '#FFFFFF' },
      { name: 'Ajax', shortName: 'AJA', rep: 86, stadium: 'Johan Cruyff Arena', capacity: 55865, primary: '#FFFFFF', secondary: '#D2122E' },
      { name: 'AZ Alkmaar', shortName: 'AZ', rep: 81, stadium: 'AFAS Stadion', capacity: 19478, primary: '#DB0029', secondary: '#FFFFFF' },
      { name: 'FC Twente', shortName: 'TWE', rep: 80, stadium: 'De Grolsch Veste', capacity: 30205, primary: '#E30613', secondary: '#FFFFFF' },
      { name: 'FC Utrecht', shortName: 'UTR', rep: 78, stadium: 'Stadion Galgenwaard', capacity: 23750, primary: '#ED1C24', secondary: '#FFFFFF' },
    ],
  },
  {
    id: 'ned_eerste', name: 'Eerste Divisie', countryId: 'ned', tier: 2, isYouth: false, reputation: 67, clubCount: 12,
    rules: DEFAULT_RULES(2, 2, 0, 0),
    cityPool: ['Volendam', 'Cambuur', 'Excelsior', 'ADO Den Haag', 'De Graafschap', 'Emmen', 'VVV-Venlo', 'Roda JC', 'Dordrecht', 'Telstar', 'Helmond', 'Eindhoven FC'],
    suffixPool: ['FC', 'SC'],
    realClubs: [],
  },

  // SCOTLAND
  {
    id: 'sco_prem', name: 'Scottish Premiership', countryId: 'sco', tier: 1, isYouth: false, reputation: 79, clubCount: 12,
    rules: DEFAULT_RULES(0, 0, 1, 4),
    cityPool: ['Glasgow', 'Edinburgh', 'Aberdeen', 'Dundee', 'Kilmarnock', 'Motherwell', 'Paisley', 'Dingwall', 'Perth'],
    suffixPool: ['FC', 'United'],
    realClubs: [
      { name: 'Celtic', shortName: 'CEL', rep: 84, stadium: 'Celtic Park', capacity: 60411, primary: '#018749', secondary: '#FFFFFF' },
      { name: 'Rangers', shortName: 'RAN', rep: 83, stadium: 'Ibrox Stadium', capacity: 50817, primary: '#1B458F', secondary: '#FFFFFF' },
      { name: 'Hearts', shortName: 'HEA', rep: 75, stadium: 'Tynecastle Park', capacity: 19852, primary: '#7A1C37', secondary: '#FFFFFF' },
      { name: 'Hibernian', shortName: 'HIB', rep: 74, stadium: 'Easter Road', capacity: 20421, primary: '#007A33', secondary: '#FFFFFF' },
      { name: 'Aberdeen', shortName: 'ABE', rep: 75, stadium: 'Pittodrie Stadium', capacity: 20866, primary: '#E11B22', secondary: '#FFFFFF' },
    ],
  },
  {
    id: 'sco_champ', name: 'Scottish Championship', countryId: 'sco', tier: 2, isYouth: false, reputation: 62, clubCount: 10,
    rules: DEFAULT_RULES(1, 3, 1, 0),
    cityPool: ['Falkirk', 'Livingston', 'Ayr', 'Partick', 'Raith', 'Dunfermline', 'Greenock', 'Queen\'s Park', 'Airdrieonians', 'Hamilton'],
    suffixPool: ['FC', 'United', 'Thistle'],
    realClubs: [],
  },

  // BELGIUM
  {
    id: 'bel_pro', name: 'Belgian Pro League', countryId: 'bel', tier: 1, isYouth: false, reputation: 83, clubCount: 16,
    rules: DEFAULT_RULES(0, 0, 2, 5),
    cityPool: ['Bruges', 'Brussels', 'Antwerp', 'Ghent', 'Genk', 'Liege', 'Charleroi', 'Mechelen'],
    suffixPool: ['KV', 'KRC', 'RSC'],
    realClubs: [
      { name: 'Club Brugge', shortName: 'CLU', rep: 85, stadium: 'Jan Breydel Stadium', capacity: 29062, primary: '#0056A3', secondary: '#000000' },
      { name: 'Anderlecht', shortName: 'AND', rep: 82, stadium: 'Lotto Park', capacity: 22500, primary: '#56297D', secondary: '#FFFFFF' },
      { name: 'Union Saint-Gilloise', shortName: 'USG', rep: 82, stadium: 'Joseph Marien', capacity: 9400, primary: '#F9D616', secondary: '#0056A3' },
      { name: 'KRC Genk', shortName: 'GNK', rep: 81, stadium: 'Cegeka Arena', capacity: 24956, primary: '#005BA9', secondary: '#FFFFFF' },
      { name: 'Royal Antwerp', shortName: 'ANT', rep: 80, stadium: 'Bosuilstadion', capacity: 16144, primary: '#D71920', secondary: '#FFFFFF' },
      { name: 'KAA Gent', shortName: 'GNT', rep: 79, stadium: 'Planet Group Arena', capacity: 20000, primary: '#004B96', secondary: '#FFFFFF' },
    ],
  },
  {
    id: 'bel_challenger', name: 'Challenger Pro League', countryId: 'bel', tier: 2, isYouth: false, reputation: 64, clubCount: 10,
    rules: DEFAULT_RULES(2, 1, 2, 0),
    cityPool: ['Zulte Waregem', 'RWDM', 'Beveren', 'Lommel', 'Patro Eisden', 'Deinze', 'Lierse', 'Eupen', 'Lokeren', 'Seraing'],
    suffixPool: ['SK', 'FC'],
    realClubs: [],
  },

  // TURKEY
  {
    id: 'tur_sl', name: 'Süper Lig', countryId: 'tur', tier: 1, isYouth: false, reputation: 82, clubCount: 16,
    rules: DEFAULT_RULES(0, 0, 3, 5),
    cityPool: ['Istanbul', 'Ankara', 'Trabzon', 'Izmir', 'Samsun', 'Konya', 'Antalya', 'Gaziantep'],
    suffixPool: ['SK', 'FK'],
    realClubs: [
      { name: 'Galatasaray', shortName: 'GAL', rep: 86, stadium: 'RAMS Park', capacity: 52652, primary: '#A90432', secondary: '#FDB912' },
      { name: 'Fenerbahce', shortName: 'FEN', rep: 85, stadium: 'Sukru Saracoglu', capacity: 47834, primary: '#002D72', secondary: '#FFED00' },
      { name: 'Besiktas', shortName: 'BJK', rep: 83, stadium: 'Tupras Stadium', capacity: 42590, primary: '#000000', secondary: '#FFFFFF' },
      { name: 'Trabzonspor', shortName: 'TRA', rep: 80, stadium: 'Papara Park', capacity: 40782, primary: '#7A1C37', secondary: '#5BB5E5' },
      { name: 'Istanbul Basaksehir', shortName: 'IBF', rep: 78, stadium: 'Fatih Terim', capacity: 17156, primary: '#EA5D1E', secondary: '#0F2547' },
    ],
  },
  {
    id: 'tur_1lig', name: 'TFF 1. Lig', countryId: 'tur', tier: 2, isYouth: false, reputation: 66, clubCount: 12,
    rules: DEFAULT_RULES(2, 1, 3, 0),
    cityPool: ['Kocaelispor', 'Karagumruk', 'Erzurumspor', 'Ankaragucu', 'Genclerbirligi', 'Pendikspor', 'Sakaryaspor', 'Manisa', 'Boluspor', 'Bandirmaspor', 'Corum', 'Adanaspor'],
    suffixPool: ['FK', 'SK'],
    realClubs: [],
  },

  // RUSSIA
  {
    id: 'rus_rpl', name: 'Russian Premier League', countryId: 'rus', tier: 1, isYouth: false, reputation: 80, clubCount: 16,
    rules: DEFAULT_RULES(0, 0, 2, 0),
    cityPool: ['Moscow', 'Saint Petersburg', 'Krasnodar', 'Kazan', 'Rostov', 'Samara', 'Voronezh', 'Grozny'],
    suffixPool: ['FC', 'PFC'],
    realClubs: [
      { name: 'Zenit Saint Petersburg', shortName: 'ZEN', rep: 84, stadium: 'Gazprom Arena', capacity: 68000, primary: '#0082CA', secondary: '#FFFFFF' },
      { name: 'FC Krasnodar', shortName: 'KRA', rep: 81, stadium: 'Krasnodar Stadium', capacity: 35179, primary: '#006838', secondary: '#000000' },
      { name: 'Spartak Moscow', shortName: 'SPA', rep: 82, stadium: 'Lukoil Arena', capacity: 45360, primary: '#E11B22', secondary: '#FFFFFF' },
      { name: 'CSKA Moscow', shortName: 'CSK', rep: 81, stadium: 'VEB Arena', capacity: 30457, primary: '#D71920', secondary: '#00428C' },
      { name: 'Dynamo Moscow', shortName: 'DYN', rep: 80, stadium: 'VTB Arena', capacity: 25716, primary: '#0056A3', secondary: '#FFFFFF' },
      { name: 'Lokomotiv Moscow', shortName: 'LOK', rep: 80, stadium: 'RZD Arena', capacity: 27320, primary: '#00843D', secondary: '#D71920' },
    ],
  },
  {
    id: 'rus_fnl', name: 'Russian First League', countryId: 'rus', tier: 2, isYouth: false, reputation: 66, clubCount: 12,
    rules: DEFAULT_RULES(2, 2, 3, 0),
    cityPool: ['Baltika', 'Torpedo', 'Ural', 'Sochi', 'Arsenal Tula', 'Rotor', 'Yenisey', 'Rodina', 'Shinnik', 'SKA-Khabarovsk', 'Chernomorets', 'Neftekhimik'],
    suffixPool: ['FC'],
    realClubs: [],
  },
  {
    id: 'rus_2l', name: 'Russian Second League', countryId: 'rus', tier: 3, isYouth: false, reputation: 54, clubCount: 10,
    rules: DEFAULT_RULES(2, 0, 2, 0),
    cityPool: ['Veles', 'Volgar', 'Spartak Kostroma', 'Leningradets', 'Chelyabinsk', 'Kuban', 'Volga', 'Tekstilshchik', 'Sibir', 'Astrakhan'],
    suffixPool: ['FC'],
    realClubs: [],
  },

  // BRAZIL
  {
    id: 'bra_a', name: 'Brasileirão Série A', countryId: 'bra', tier: 1, isYouth: false, reputation: 88, clubCount: 20,
    rules: DEFAULT_RULES(0, 0, 4, 6),
    cityPool: ['Rio de Janeiro', 'Sao Paulo', 'Belo Horizonte', 'Porto Alegre', 'Salvador', 'Fortaleza', 'Curitiba', 'Recife'],
    suffixPool: ['FC', 'EC', 'SC'],
    realClubs: [
      { name: 'Flamengo', shortName: 'FLA', rep: 89, stadium: 'Maracana', capacity: 78838, primary: '#C52613', secondary: '#000000' },
      { name: 'Palmeiras', shortName: 'PAL', rep: 89, stadium: 'Allianz Parque', capacity: 43713, primary: '#006437', secondary: '#FFFFFF' },
      { name: 'Botafogo', shortName: 'BOT', rep: 86, stadium: 'Nilton Santos', capacity: 46831, primary: '#000000', secondary: '#FFFFFF' },
      { name: 'Atletico Mineiro', shortName: 'CAM', rep: 85, stadium: 'Arena MRV', capacity: 46000, primary: '#000000', secondary: '#FFFFFF' },
      { name: 'Sao Paulo', shortName: 'SAO', rep: 84, stadium: 'Morumbi', capacity: 66795, primary: '#FF0000', secondary: '#000000' },
      { name: 'Internacional', shortName: 'INT', rep: 83, stadium: 'Beira-Rio', capacity: 50842, primary: '#E5050F', secondary: '#FFFFFF' },
      { name: 'Fluminense', shortName: 'FLU', rep: 82, stadium: 'Maracana', capacity: 78838, primary: '#8A002A', secondary: '#00613C' },
      { name: 'Corinthians', shortName: 'COR', rep: 83, stadium: 'Neo Quimica Arena', capacity: 49205, primary: '#FFFFFF', secondary: '#000000' },
      { name: 'Gremio', shortName: 'GRE', rep: 82, stadium: 'Arena do Gremio', capacity: 55662, primary: '#0D80BF', secondary: '#000000' },
      { name: 'Cruzeiro', shortName: 'CRU', rep: 81, stadium: 'Mineirao', capacity: 61927, primary: '#003A96', secondary: '#FFFFFF' },
    ],
  },
  {
    id: 'bra_b', name: 'Brasileirão Série B', countryId: 'bra', tier: 2, isYouth: false, reputation: 72, clubCount: 12,
    rules: DEFAULT_RULES(4, 0, 4, 0),
    cityPool: ['Santos', 'Coritiba', 'Goias', 'Ceara', 'America MG', 'Avai', 'Vila Nova', 'Ponte Preta', 'Guarani', 'Chapecoense', 'Paysandu', 'CRB'],
    suffixPool: ['FC', 'EC'],
    realClubs: [
      { name: 'Santos FC', shortName: 'SAN', rep: 78, stadium: 'Vila Belmiro', capacity: 16068, primary: '#FFFFFF', secondary: '#000000' },
    ],
  },

  // ARGENTINA
  {
    id: 'arg_pd', name: 'Liga Profesional Argentina', countryId: 'arg', tier: 1, isYouth: false, reputation: 85, clubCount: 18,
    rules: DEFAULT_RULES(0, 0, 2, 6),
    cityPool: ['Buenos Aires', 'Avellaneda', 'Rosario', 'La Plata', 'Cordoba', 'Mendoza', 'Lanus', 'Tigre'],
    suffixPool: ['CA', 'Club'],
    realClubs: [
      { name: 'River Plate', shortName: 'RIV', rep: 88, stadium: 'Mas Monumental', capacity: 84567, primary: '#FFFFFF', secondary: '#E30613' },
      { name: 'Boca Juniors', shortName: 'BOC', rep: 87, stadium: 'La Bombonera', capacity: 54000, primary: '#0033A0', secondary: '#FFD100' },
      { name: 'Racing Club', shortName: 'RAC', rep: 83, stadium: 'El Cilindro', capacity: 55000, primary: '#75AADB', secondary: '#FFFFFF' },
      { name: 'Independiente', shortName: 'IND', rep: 80, stadium: 'Libertadores de America', capacity: 42069, primary: '#E30613', secondary: '#FFFFFF' },
      { name: 'San Lorenzo', shortName: 'SLO', rep: 79, stadium: 'Nuevo Gasometro', capacity: 47964, primary: '#003366', secondary: '#D71920' },
      { name: 'Velez Sarsfield', shortName: 'VEL', rep: 81, stadium: 'Jose Amalfitani', capacity: 49540, primary: '#FFFFFF', secondary: '#004E9A' },
    ],
  },
  {
    id: 'arg_pn', name: 'Primera Nacional', countryId: 'arg', tier: 2, isYouth: false, reputation: 68, clubCount: 12,
    rules: DEFAULT_RULES(2, 0, 2, 0),
    cityPool: ['Colon', 'San Martin Tucuman', 'Quilmes', 'Ferro', 'Chacarita', 'Nueva Chicago', 'Gimnasia Jujuy', 'Temperley', 'Almirante Brown', 'Atlanta', 'Moron', 'All Boys'],
    suffixPool: ['CA'],
    realClubs: [],
  },

  // UNITED STATES
  {
    id: 'usa_mls', name: 'Major League Soccer', countryId: 'usa', tier: 1, isYouth: false, reputation: 80, clubCount: 18,
    rules: DEFAULT_RULES(0, 0, 0, 4),
    cityPool: ['Miami', 'Los Angeles', 'New York', 'Columbus', 'Cincinnati', 'Seattle', 'Atlanta', 'Austin', 'Philadelphia', 'Orlando', 'Portland', 'Dallas'],
    suffixPool: ['FC', 'SC', 'United'],
    realClubs: [
      { name: 'Inter Miami CF', shortName: 'MIA', rep: 83, stadium: 'Chase Stadium', capacity: 21550, primary: '#F7B5CD', secondary: '#231F20' },
      { name: 'LAFC', shortName: 'LAFC', rep: 81, stadium: 'BMO Stadium', capacity: 22000, primary: '#000000', secondary: '#C39E6D' },
      { name: 'LA Galaxy', shortName: 'LAG', rep: 80, stadium: 'Dignity Health Sports Park', capacity: 27000, primary: '#00245D', secondary: '#FFD200' },
      { name: 'Columbus Crew', shortName: 'CLB', rep: 80, stadium: 'Lower.com Field', capacity: 20371, primary: '#FEDD00', secondary: '#000000' },
      { name: 'Seattle Sounders', shortName: 'SEA', rep: 79, stadium: 'Lumen Field', capacity: 68740, primary: '#5D9741', secondary: '#005595' },
      { name: 'Atlanta United', shortName: 'ATL', rep: 78, stadium: 'Mercedes-Benz Stadium', capacity: 71000, primary: '#80000A', secondary: '#A19060' },
    ],
  },
  {
    id: 'usa_uslc', name: 'USL Championship', countryId: 'usa', tier: 2, isYouth: false, reputation: 62, clubCount: 12,
    rules: DEFAULT_RULES(0, 0, 0, 0),
    cityPool: ['Louisville', 'Sacramento', 'Phoenix', 'Charleston', 'Tampa Bay', 'New Mexico', 'Indy', 'Pittsburgh', 'Detroit', 'San Antonio', 'Orange County', 'Oakland'],
    suffixPool: ['FC', 'United', 'SC'],
    realClubs: [],
  },
  {
    id: 'usa_mlsnext', name: 'MLS NEXT Pro', countryId: 'usa', tier: 9, isYouth: true, youthLevel: 'U21', reputation: 56, clubCount: 10,
    rules: DEFAULT_RULES(0, 0, 0, 0),
    cityPool: ['Miami II', 'LAFC 2', 'Philadelphia II', 'Columbus 2', 'Tacoma Defiance', 'North Texas SC', 'New England II', 'Orlando City B', 'NYRB II', 'Atlanta Utd 2'],
    suffixPool: [''],
    realClubs: [],
  },

  // MEXICO
  {
    id: 'mex_ligamx', name: 'Liga MX', countryId: 'mex', tier: 1, isYouth: false, reputation: 81, clubCount: 18,
    rules: DEFAULT_RULES(0, 0, 0, 4),
    cityPool: ['Mexico City', 'Guadalajara', 'Monterrey', 'Toluca', 'Pachuca', 'Leon', 'Puebla', 'Tijuana'],
    suffixPool: ['CF', 'Club'],
    realClubs: [
      { name: 'Club America', shortName: 'AME', rep: 84, stadium: 'Estadio Azteca', capacity: 87523, primary: '#F5E153', secondary: '#002B5C' },
      { name: 'Monterrey', shortName: 'MTY', rep: 82, stadium: 'Estadio BBVA', capacity: 53500, primary: '#002D62', secondary: '#FFFFFF' },
      { name: 'Tigres UANL', shortName: 'TIG', rep: 82, stadium: 'Estadio Universitario', capacity: 41886, primary: '#FDB913', secondary: '#003B79' },
      { name: 'Chivas Guadalajara', shortName: 'GDL', rep: 80, stadium: 'Estadio Akron', capacity: 49850, primary: '#E30613', secondary: '#FFFFFF' },
      { name: 'Cruz Azul', shortName: 'CAZ', rep: 81, stadium: 'Estadio Ciudad de los Deportes', capacity: 36681, primary: '#0056A3', secondary: '#FFFFFF' },
    ],
  },
  {
    id: 'mex_exp', name: 'Liga de Expansión MX', countryId: 'mex', tier: 2, isYouth: false, reputation: 64, clubCount: 10,
    rules: DEFAULT_RULES(0, 0, 0, 0),
    cityPool: ['Atlante', 'Leones Negros', 'Celaya', 'Morelia', 'Tapatio', 'Mineros', 'Cancun', 'Venados', 'Oaxaca', 'Dorados'],
    suffixPool: ['FC'],
    realClubs: [],
  },

  // JAPAN
  {
    id: 'jpn_j1', name: 'J1 League', countryId: 'jpn', tier: 1, isYouth: false, reputation: 79, clubCount: 16,
    rules: DEFAULT_RULES(0, 0, 3, 4),
    cityPool: ['Tokyo', 'Yokohama', 'Kawasaki', 'Kobe', 'Urawa', 'Kashima', 'Hiroshima', 'Osaka'],
    suffixPool: ['FC'],
    realClubs: [
      { name: 'Vissel Kobe', shortName: 'KOB', rep: 81, stadium: 'Noevir Stadium', capacity: 30132, primary: '#9E0B22', secondary: '#FFFFFF' },
      { name: 'Yokohama F. Marinos', shortName: 'YFM', rep: 80, stadium: 'Nissan Stadium', capacity: 72327, primary: '#004098', secondary: '#E60012' },
      { name: 'Kawasaki Frontale', shortName: 'KAW', rep: 79, stadium: 'Uvance Todoroki', capacity: 26232, primary: '#009BE3', secondary: '#000000' },
      { name: 'Urawa Red Diamonds', shortName: 'URA', rep: 79, stadium: 'Saitama Stadium', capacity: 63700, primary: '#E60012', secondary: '#FFFFFF' },
      { name: 'Kashima Antlers', shortName: 'KAS', rep: 78, stadium: 'Kashima Stadium', capacity: 38669, primary: '#B20020', secondary: '#0D2240' },
    ],
  },
  {
    id: 'jpn_j2', name: 'J2 League', countryId: 'jpn', tier: 2, isYouth: false, reputation: 64, clubCount: 10,
    rules: DEFAULT_RULES(2, 1, 2, 0),
    cityPool: ['Shimizu', 'Yokohama FC', 'Nagasaki', 'Chiba', 'Sendai', 'Yamagata', 'Okayama', 'Oita', 'Kofu', 'Tokushima'],
    suffixPool: ['FC'],
    realClubs: [],
  },

  // SOUTH KOREA
  {
    id: 'kor_k1', name: 'K League 1', countryId: 'kor', tier: 1, isYouth: false, reputation: 77, clubCount: 12,
    rules: DEFAULT_RULES(0, 0, 2, 3),
    cityPool: ['Ulsan', 'Seoul', 'Pohang', 'Jeonbuk', 'Gangwon', 'Gimcheon', 'Suwon', 'Gwangju', 'Jeju', 'Daejeon', 'Daegu', 'Incheon'],
    suffixPool: ['FC', 'Hyundai'],
    realClubs: [
      { name: 'Ulsan HD', shortName: 'ULS', rep: 80, stadium: 'Ulsan Munsu', capacity: 44102, primary: '#00428C', secondary: '#FFD100' },
      { name: 'FC Seoul', shortName: 'SEO', rep: 77, stadium: 'Seoul World Cup Stadium', capacity: 66704, primary: '#B81D24', secondary: '#000000' },
      { name: 'Pohang Steelers', shortName: 'POH', rep: 77, stadium: 'Pohang Steel Yard', capacity: 17443, primary: '#E30613', secondary: '#000000' },
      { name: 'Jeonbuk Hyundai', shortName: 'JEO', rep: 77, stadium: 'Jeonju World Cup Stadium', capacity: 42477, primary: '#006838', secondary: '#FFFFFF' },
    ],
  },
  {
    id: 'kor_k2', name: 'K League 2', countryId: 'kor', tier: 2, isYouth: false, reputation: 61, clubCount: 10,
    rules: DEFAULT_RULES(1, 2, 0, 0),
    cityPool: ['Anyang', 'Busan IPark', 'Suwon Bluewings', 'Seoul E-Land', 'Asan', 'Jeonnam', 'Bucheon', 'Gimpo', 'Seongnam', 'Cheonan'],
    suffixPool: ['FC'],
    realClubs: [],
  },

  // SAUDI ARABIA
  {
    id: 'ksa_spl', name: 'Saudi Pro League', countryId: 'ksa', tier: 1, isYouth: false, reputation: 82, clubCount: 14,
    rules: DEFAULT_RULES(0, 0, 3, 3),
    cityPool: ['Riyadh', 'Jeddah', 'Dammam', 'Buraydah', 'Mecca', 'Khobar', 'Abha'],
    suffixPool: ['Al-', 'FC'],
    realClubs: [
      { name: 'Al-Hilal', shortName: 'HIL', rep: 86, stadium: 'Kingdom Arena', capacity: 26000, primary: '#0056A3', secondary: '#FFFFFF' },
      { name: 'Al-Nassr', shortName: 'NAS', rep: 84, stadium: 'Al-Awwal Park', capacity: 25000, primary: '#FFD100', secondary: '#0038A8' },
      { name: 'Al-Ittihad', shortName: 'ITT', rep: 83, stadium: 'King Abdullah Sports City', capacity: 62345, primary: '#FFD100', secondary: '#000000' },
      { name: 'Al-Ahli Saudi', shortName: 'AHL', rep: 82, stadium: 'Prince Abdullah Al-Faisal', capacity: 27000, primary: '#006838', secondary: '#FFFFFF' },
      { name: 'Al-Qadsiah', shortName: 'QAD', rep: 78, stadium: 'Prince Saud bin Jalawi', capacity: 15000, primary: '#E30613', secondary: '#FFD100' },
    ],
  },
  {
    id: 'ksa_d1', name: 'Saudi First Division', countryId: 'ksa', tier: 2, isYouth: false, reputation: 62, clubCount: 10,
    rules: DEFAULT_RULES(3, 0, 3, 0),
    cityPool: ['Neom', 'Al-Hazem', 'Al-Adalah', 'Abha', 'Al-Tai', 'Al-Faisaly', 'Al-Batin', 'Al-Jabalain', 'Al-Arabia', 'Jeddah Club'],
    suffixPool: ['SC'],
    realClubs: [],
  },

  // EGYPT
  {
    id: 'egy_pl', name: 'Egyptian Premier League', countryId: 'egy', tier: 1, isYouth: false, reputation: 76, clubCount: 14,
    rules: DEFAULT_RULES(0, 0, 2, 4),
    cityPool: ['Cairo', 'Alexandria', 'Ismailia', 'Port Said', 'Giza', 'El Mahalla', 'Aswan'],
    suffixPool: ['SC', 'FC'],
    realClubs: [
      { name: 'Al Ahly', shortName: 'AHL', rep: 82, stadium: 'Cairo International Stadium', capacity: 75000, primary: '#D71920', secondary: '#FFFFFF' },
      { name: 'Zamalek', shortName: 'ZAM', rep: 79, stadium: 'Cairo International Stadium', capacity: 75000, primary: '#FFFFFF', secondary: '#D71920' },
      { name: 'Pyramids FC', shortName: 'PYR', rep: 78, stadium: '30 June Stadium', capacity: 30000, primary: '#004A99', secondary: '#FFFFFF' },
    ],
  },
  {
    id: 'egy_d2', name: 'Egyptian Second Division', countryId: 'egy', tier: 2, isYouth: false, reputation: 58, clubCount: 10,
    rules: DEFAULT_RULES(3, 0, 2, 0),
    cityPool: ['Wadi Degla', 'Petrojet', 'Ghazl El Mahalla', 'Haras El Hodoud', 'Tersana', 'Asyut', 'Suez', 'Tanta', 'Mansoura', 'Qena'],
    suffixPool: ['SC'],
    realClubs: [],
  },

  // MOROCCO
  {
    id: 'mar_bp', name: 'Botola Pro', countryId: 'mar', tier: 1, isYouth: false, reputation: 75, clubCount: 12,
    rules: DEFAULT_RULES(0, 0, 2, 4),
    cityPool: ['Casablanca', 'Rabat', 'Berkane', 'Tangier', 'Fez', 'Agadir', 'Marrakesh', 'Tetouan'],
    suffixPool: ['AC', 'FC'],
    realClubs: [
      { name: 'Wydad AC', shortName: 'WAC', rep: 79, stadium: 'Stade Mohammed V', capacity: 45891, primary: '#D71920', secondary: '#FFFFFF' },
      { name: 'Raja CA', shortName: 'RCA', rep: 79, stadium: 'Stade Mohammed V', capacity: 45891, primary: '#00843D', secondary: '#FFFFFF' },
      { name: 'AS FAR Rabat', shortName: 'FAR', rep: 78, stadium: 'Prince Moulay Abdellah', capacity: 53000, primary: '#000000', secondary: '#D71920' },
      { name: 'RS Berkane', shortName: 'RSB', rep: 77, stadium: 'Stade Municipal de Berkane', capacity: 15000, primary: '#F37021', secondary: '#000000' },
    ],
  },
  {
    id: 'mar_b2', name: 'Botola 2', countryId: 'mar', tier: 2, isYouth: false, reputation: 57, clubCount: 10,
    rules: DEFAULT_RULES(2, 0, 2, 0),
    cityPool: ['Kawkab Marrakesh', 'Difaâ El Jadidi', 'Olympique Khouribga', 'Mouloudia Oujda', 'Youssoufia Berrechid', 'Kenitra', 'Sale', 'Temara', 'Ben Guerir', 'Oued Zem'],
    suffixPool: ['FC'],
    realClubs: [],
  },

  // AUSTRALIA
  {
    id: 'aus_al', name: 'A-League Men', countryId: 'aus', tier: 1, isYouth: false, reputation: 73, clubCount: 12,
    rules: DEFAULT_RULES(0, 0, 0, 2),
    cityPool: ['Sydney', 'Melbourne', 'Brisbane', 'Adelaide', 'Perth', 'Central Coast', 'Newcastle', 'Wellington', 'Auckland', 'Macarthur'],
    suffixPool: ['FC', 'United'],
    realClubs: [
      { name: 'Sydney FC', shortName: 'SYD', rep: 74, stadium: 'Allianz Stadium', capacity: 42500, primary: '#56A0D3', secondary: '#002B5C' },
      { name: 'Melbourne City', shortName: 'MCY', rep: 74, stadium: 'AAMI Park', capacity: 30050, primary: '#6CABDD', secondary: '#FFFFFF' },
      { name: 'Melbourne Victory', shortName: 'MVC', rep: 74, stadium: 'AAMI Park', capacity: 30050, primary: '#001F5B', secondary: '#FFFFFF' },
      { name: 'Central Coast Mariners', shortName: 'CCM', rep: 74, stadium: 'Industree Group Stadium', capacity: 20059, primary: '#FFD100', secondary: '#0038A8' },
    ],
  },
  {
    id: 'aus_npl', name: 'National Premier Leagues (State)', countryId: 'aus', tier: 2, isYouth: false, reputation: 55, clubCount: 10,
    rules: DEFAULT_RULES(0, 0, 0, 0),
    cityPool: ['South Melbourne', 'Sydney Olympic', 'APIA Leichhardt', 'Avondale', 'Heidelberg', 'Marconi Stallions', 'Oakleigh Cannons', 'Gold Coast Knights', 'Brisbane Strikers', 'Adelaide City'],
    suffixPool: ['FC'],
    realClubs: [],
  },
];

export const CUP_SEEDS: CupSeed[] = [
  // England
  { id: 'cup_fa', name: 'FA Cup', type: 'Domestic Cup', countryId: 'eng', prizeMoney: 4000000, reputation: 92 },
  { id: 'cup_efl', name: 'EFL Cup', type: 'Domestic Cup', countryId: 'eng', prizeMoney: 1500000, reputation: 82 },
  { id: 'cup_fayouth', name: 'FA Youth Cup', type: 'Youth Cup', countryId: 'eng', prizeMoney: 150000, reputation: 68 },
  // Spain
  { id: 'cup_cdr', name: 'Copa del Rey', type: 'Domestic Cup', countryId: 'esp', prizeMoney: 3500000, reputation: 90 },
  { id: 'cup_cdrj', name: 'Copa del Rey Juvenil', type: 'Youth Cup', countryId: 'esp', prizeMoney: 120000, reputation: 66 },
  // Germany
  { id: 'cup_dfb', name: 'DFB-Pokal', type: 'Domestic Cup', countryId: 'ger', prizeMoney: 4200000, reputation: 90 },
  { id: 'cup_dfbj', name: 'DFB-Pokal der Junioren', type: 'Youth Cup', countryId: 'ger', prizeMoney: 120000, reputation: 65 },
  // Italy
  { id: 'cup_coppa', name: 'Coppa Italia', type: 'Domestic Cup', countryId: 'ita', prizeMoney: 3800000, reputation: 89 },
  { id: 'cup_primavera', name: 'Coppa Italia Primavera', type: 'Youth Cup', countryId: 'ita', prizeMoney: 110000, reputation: 64 },
  // France
  { id: 'cup_cdf', name: 'Coupe de France', type: 'Domestic Cup', countryId: 'fra', prizeMoney: 2800000, reputation: 86 },
  { id: 'cup_gambardella', name: 'Coupe Gambardella', type: 'Youth Cup', countryId: 'fra', prizeMoney: 110000, reputation: 65 },
  // Portugal, Netherlands, Scotland, Belgium, Turkey, Russia
  { id: 'cup_taca', name: 'Taça de Portugal', type: 'Domestic Cup', countryId: 'por', prizeMoney: 1800000, reputation: 82 },
  { id: 'cup_knvb', name: 'KNVB Cup', type: 'Domestic Cup', countryId: 'ned', prizeMoney: 1800000, reputation: 82 },
  { id: 'cup_sco', name: 'Scottish Cup', type: 'Domestic Cup', countryId: 'sco', prizeMoney: 1200000, reputation: 78 },
  { id: 'cup_bel', name: 'Belgian Cup', type: 'Domestic Cup', countryId: 'bel', prizeMoney: 1400000, reputation: 79 },
  { id: 'cup_tur', name: 'Turkish Cup', type: 'Domestic Cup', countryId: 'tur', prizeMoney: 1600000, reputation: 79 },
  { id: 'cup_rus', name: 'Russian Cup (Regions & RPL Path)', type: 'Domestic Cup', countryId: 'rus', prizeMoney: 2000000, reputation: 80 },
  // Americas, Asia, Africa, Oceania
  { id: 'cup_bra', name: 'Copa do Brasil', type: 'Domestic Cup', countryId: 'bra', prizeMoney: 6000000, reputation: 88 },
  { id: 'cup_arg', name: 'Copa Argentina', type: 'Domestic Cup', countryId: 'arg', prizeMoney: 2200000, reputation: 82 },
  { id: 'cup_usa', name: 'U.S. Open Cup', type: 'Domestic Cup', countryId: 'usa', prizeMoney: 1000000, reputation: 75 },
  { id: 'cup_mex', name: 'Campeón de Campeones', type: 'Super Cup', countryId: 'mex', prizeMoney: 1200000, reputation: 76 },
  { id: 'cup_jpn', name: 'Emperor\'s Cup', type: 'Domestic Cup', countryId: 'jpn', prizeMoney: 1500000, reputation: 78 },
  { id: 'cup_kor', name: 'Korean FA Cup', type: 'Domestic Cup', countryId: 'kor', prizeMoney: 1200000, reputation: 76 },
  { id: 'cup_ksa', name: 'King Cup', type: 'Domestic Cup', countryId: 'ksa', prizeMoney: 3500000, reputation: 80 },
  { id: 'cup_egy', name: 'Egypt Cup', type: 'Domestic Cup', countryId: 'egy', prizeMoney: 900000, reputation: 75 },
  { id: 'cup_mar', name: 'Throne Cup', type: 'Domestic Cup', countryId: 'mar', prizeMoney: 800000, reputation: 74 },
  { id: 'cup_aus', name: 'Australia Cup', type: 'Domestic Cup', countryId: 'aus', prizeMoney: 700000, reputation: 72 },

  // Continental Competitions
  { id: 'cont_ucl', name: 'UEFA Champions League', type: 'Continental', confederation: 'UEFA', prizeMoney: 85000000, reputation: 99 },
  { id: 'cont_uel', name: 'UEFA Europa League', type: 'Continental', confederation: 'UEFA', prizeMoney: 30000000, reputation: 91 },
  { id: 'cont_uecl', name: 'UEFA Conference League', type: 'Continental', confederation: 'UEFA', prizeMoney: 15000000, reputation: 84 },
  { id: 'cont_uyl', name: 'UEFA Youth League', type: 'Youth Continental', confederation: 'UEFA', prizeMoney: 1000000, reputation: 76 },
  { id: 'cont_acle', name: 'AFC Champions League Elite', type: 'Continental', confederation: 'AFC', prizeMoney: 18000000, reputation: 87 },
  { id: 'cont_acl2', name: 'AFC Champions League Two', type: 'Continental', confederation: 'AFC', prizeMoney: 6000000, reputation: 78 },
  { id: 'cont_cafcl', name: 'CAF Champions League', type: 'Continental', confederation: 'CAF', prizeMoney: 8000000, reputation: 85 },
  { id: 'cont_cafcc', name: 'CAF Confederation Cup', type: 'Continental', confederation: 'CAF', prizeMoney: 4000000, reputation: 77 },
  { id: 'cont_concacaf', name: 'CONCACAF Champions Cup', type: 'Continental', confederation: 'CONCACAF', prizeMoney: 7000000, reputation: 84 },
  { id: 'cont_lib', name: 'Copa Libertadores', type: 'Continental', confederation: 'CONMEBOL', prizeMoney: 28000000, reputation: 94 },
  { id: 'cont_sud', name: 'Copa Sudamericana', type: 'Continental', confederation: 'CONMEBOL', prizeMoney: 12000000, reputation: 84 },
  { id: 'cont_ofc', name: 'OFC Champions League', type: 'Continental', confederation: 'OFC', prizeMoney: 1500000, reputation: 72 },
];
