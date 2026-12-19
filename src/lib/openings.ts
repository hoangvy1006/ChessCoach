type Opening = { moves: string[]; name: string };

/** Small opening book (SAN moves) used for opening names and "book move" detection. */
export const OPENINGS: Opening[] = [
  { moves: ['e4'], name: 'Khai cuộc Vua (1. e4)' },
  { moves: ['e4', 'e5'], name: 'Khai cuộc Mở (1... e5)' },
  { moves: ['e4', 'e5', 'Nf3'], name: 'Khai cuộc Mở: 2. Mf3' },
  { moves: ['e4', 'e5', 'Nf3', 'Nc6'], name: 'Khai cuộc Mở: 2... Mc6' },
  { moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'], name: 'Khai cuộc Ý (Italian Game)' },
  { moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'], name: 'Khai cuộc Ý: Giuoco Piano' },
  { moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6'], name: 'Khai cuộc Ý: Phòng thủ Hai Mã (Two Knights)' },
  { moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Be7'], name: 'Khai cuộc Ý: Phòng thủ Hungary' },
  { moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'], name: 'Khai cuộc Tây Ban Nha (Ruy Lopez)' },
  { moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6'], name: 'Ruy Lopez: Phòng thủ Morphy' },
  { moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6'], name: 'Ruy Lopez: Phòng thủ Berlin' },
  { moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4'], name: 'Khai cuộc Scotch' },
  { moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Nc3'], name: 'Khai cuộc Bốn Mã (Four Knights)' },
  { moves: ['e4', 'e5', 'Nf3', 'Nf6'], name: 'Phòng thủ Petrov (Nga)' },
  { moves: ['e4', 'e5', 'Nf3', 'd6'], name: 'Phòng thủ Philidor' },
  { moves: ['e4', 'e5', 'Nc3'], name: 'Khai cuộc Vienna' },
  { moves: ['e4', 'e5', 'Bc4'], name: 'Khai cuộc Tượng (Bishop’s Opening)' },
  { moves: ['e4', 'e5', 'f4'], name: 'Khai cuộc Vua Gambit (King’s Gambit)' },
  { moves: ['e4', 'e5', 'd4'], name: 'Khai cuộc Trung tâm (Center Game)' },
  { moves: ['e4', 'c5'], name: 'Phòng thủ Sicilia (Sicilian Defense)' },
  { moves: ['e4', 'c5', 'Nf3'], name: 'Sicilia: 2. Mf3' },
  { moves: ['e4', 'c5', 'Nf3', 'd6'], name: 'Sicilia: Phòng thủ Najdorf/Classical' },
  { moves: ['e4', 'c5', 'Nf3', 'Nc6'], name: 'Sicilia: Phòng thủ Cổ điển' },
  { moves: ['e4', 'c5', 'Nc3'], name: 'Sicilia: Phòng thủ Kín (Closed)' },
  { moves: ['e4', 'c5', 'c3'], name: 'Sicilia: Phòng thủ Alapin' },
  { moves: ['e4', 'e6'], name: 'Phòng thủ Pháp (French Defense)' },
  { moves: ['e4', 'e6', 'd4', 'd5'], name: 'Phòng thủ Pháp: 2. d4 d5' },
  { moves: ['e4', 'c6'], name: 'Phòng thủ Caro-Kann' },
  { moves: ['e4', 'c6', 'd4', 'd5'], name: 'Caro-Kann: 2. d4 d5' },
  { moves: ['e4', 'd5'], name: 'Phòng thủ Scandinavia' },
  { moves: ['e4', 'Nf6'], name: 'Phòng thủ Alekhine' },
  { moves: ['e4', 'd6'], name: 'Phòng thủ Pirc' },
  { moves: ['e4', 'g6'], name: 'Phòng thủ Hiện đại (Modern Defense)' },
  { moves: ['e4', 'Nc6'], name: 'Phòng thủ Nimzowitsch' },
  { moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O'], name: 'Ruy Lopez: Phòng thủ Morphy, nhập thành ngắn' },

  { moves: ['d4'], name: 'Khai cuộc Hậu (1. d4)' },
  { moves: ['d4', 'd5'], name: 'Khai cuộc Kín (1... d5)' },
  { moves: ['d4', 'd5', 'c4'], name: 'Gambit Hậu (Queen’s Gambit)' },
  { moves: ['d4', 'd5', 'c4', 'e6'], name: 'Gambit Hậu: Phòng thủ Từ chối (QGD)' },
  { moves: ['d4', 'd5', 'c4', 'dxc4'], name: 'Gambit Hậu: Phòng thủ Chấp nhận (QGA)' },
  { moves: ['d4', 'd5', 'c4', 'c6'], name: 'Gambit Hậu: Phòng thủ Slav' },
  { moves: ['d4', 'd5', 'Nf3'], name: 'Khai cuộc Kín: 2. Mf3' },
  { moves: ['d4', 'd5', 'Nf3', 'Nf6', 'c4'], name: 'Gambit Hậu: Phòng thủ Marshall' },
  { moves: ['d4', 'd5', 'Bf4'], name: 'Khai cuộc Luân Đôn (London System)' },
  { moves: ['d4', 'd5', 'Bf4', 'Nf6', 'Nf3'], name: 'Hệ thống Luân Đôn' },
  { moves: ['d4', 'Nf6'], name: 'Phòng thủ Ấn Độ (Indian Defense)' },
  { moves: ['d4', 'Nf6', 'c4', 'e6'], name: 'Phòng thủ Ấn Độ: Nimzo/QID' },
  { moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4'], name: 'Phòng thủ Nimzo-Ấn Độ' },
  { moves: ['d4', 'Nf6', 'c4', 'e6', 'Nf3', 'b6'], name: 'Phòng thủ Ấn Độ Hậu (Queen’s Indian)' },
  { moves: ['d4', 'Nf6', 'c4', 'g6'], name: 'Phòng thủ Ấn Độ Vua / Grünfeld' },
  { moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6'], name: 'Phòng thủ Ấn Độ Vua (King’s Indian)' },
  { moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'd5'], name: 'Phòng thủ Grünfeld' },
  { moves: ['d4', 'Nf6', 'c4', 'e5'], name: 'Gambit Budapest' },
  { moves: ['d4', 'Nf6', 'Nf3'], name: 'Hệ thống Ấn Độ: 2. Mf3' },
  { moves: ['d4', 'f5'], name: 'Phòng thủ Hà Lan (Dutch Defense)' },
  { moves: ['d4', 'd6'], name: 'Phòng thủ Pirc/Ấn Độ Cổ (Old Indian)' },
  { moves: ['d4', 'e6'], name: 'Phòng thủ Pháp: 1... e6' },

  { moves: ['c4'], name: 'Khai cuộc Anh (English Opening)' },
  { moves: ['c4', 'e5'], name: 'Khai cuộc Anh: Biến Sicily đảo chiều' },
  { moves: ['c4', 'Nf6'], name: 'Khai cuộc Anh: Phòng thủ Ấn Độ' },
  { moves: ['Nf3'], name: 'Khai cuộc Réti' },
  { moves: ['Nf3', 'd5', 'c4'], name: 'Khai cuộc Réti: 2. c4' },
  { moves: ['g3'], name: 'Khai cuộc Hungarische / Hệ thống Ý' },
  { moves: ['b3'], name: 'Khai cuộc Larsen' },
  { moves: ['b4'], name: 'Khai cuộc Soko (Orangutan)' },
  { moves: ['f4'], name: 'Khai cuộc Quạ (Bird’s Opening)' },
  { moves: ['Nc3'], name: 'Khai cuộc Dunst' },
];

/** Longest opening name matching the start of a SAN move list. */
export function openingNameFor(sans: string[]): string | null {
  let best: string | null = null;
  let bestLen = 0;
  for (const o of OPENINGS) {
    if (o.moves.length <= bestLen || o.moves.length > sans.length) continue;
    let ok = true;
    for (let i = 0; i < o.moves.length; i++) {
      if (o.moves[i] !== sans[i]) {
        ok = false;
        break;
      }
    }
    if (ok) {
      best = o.name;
      bestLen = o.moves.length;
    }
  }
  return best;
}
