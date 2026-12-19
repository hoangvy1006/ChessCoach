import { createContext, useContext } from 'react';
import type { Verdict } from './types';

export type CoachId = 'minh' | 'lan' | 'khoa' | 'ba';

export type HairStyle = 'short' | 'long' | 'spiky' | 'bald';

/** How the cartoon avatar is drawn. */
export type CoachLook = {
  skin: string;
  skinShade: string;
  hair: string;
  hairStyle: HairStyle;
  beard: boolean;
  glasses: boolean;
  sweater: string;
  sweaterDark: string;
  collar: string;
};

export type Coach = {
  id: CoachId;
  name: string;
  title: string;
  desc: string;
  look: CoachLook;
  /** Short reactions said before the move comment; one is picked per move. */
  reactions: Record<Verdict, string[]>;
};

export const COACHES: Coach[] = [
  {
    id: 'minh',
    name: 'Thầy Minh',
    title: 'Điềm đạm · chiến lược',
    desc: 'Giải thích từ tốn, chú trọng kế hoạch và cách suy nghĩ đằng sau mỗi nước đi.',
    look: {
      skin: '#f3c19b',
      skinShade: '#cf9068',
      hair: '#6f4a2e',
      hairStyle: 'short',
      beard: true,
      glasses: true,
      sweater: '#3e6b77',
      sweaterDark: '#2f5560',
      collar: '#f2f1ee',
    },
    reactions: {
      brilliant: ['Một nước đi đáng nhớ.', 'Rất sâu sắc — đúng tinh thần của cờ vua.'],
      great: ['Bạn đã tìm ra nước then chốt.', 'Nước đi rất có chiều sâu.'],
      best: ['Chính xác.', 'Đúng như tôi mong đợi.'],
      excellent: ['Rất tốt.', 'Một lựa chọn vững vàng.'],
      good: ['Ổn.', 'Nước đi hợp lý.'],
      inaccuracy: ['Hãy suy nghĩ thêm một chút.', 'Chưa phải lựa chọn tốt nhất.'],
      mistake: ['Ta cần cẩn thận hơn ở đây.', 'Nước này để lại điểm yếu.'],
      miss: ['Cơ hội đã đến mà ta chưa nắm lấy.', 'Đối thủ vừa sơ hở, hãy nhìn kỹ hơn.'],
      blunder: ['Dừng lại và xem kỹ nhé.', 'Đây là khoảnh khắc quyết định.'],
      book: ['Theo đúng lý thuyết.', 'Khai cuộc bài bản.'],
      forced: ['Không còn lựa chọn khác.', 'Nước bắt buộc.'],
    },
  },
  {
    id: 'lan',
    name: 'Cô Lan',
    title: 'Nhiệt tình · cổ vũ',
    desc: 'Luôn khích lệ, khen ngợi từng tiến bộ nhỏ và nhắc lỗi một cách nhẹ nhàng.',
    look: {
      skin: '#f6cfae',
      skinShade: '#d99b78',
      hair: '#2b1d16',
      hairStyle: 'long',
      beard: false,
      glasses: false,
      sweater: '#c65b7c',
      sweaterDark: '#a3445f',
      collar: '#fbe9ee',
    },
    reactions: {
      brilliant: ['Trời ơi, đỉnh quá!', 'Cô phải vỗ tay cho nước này!'],
      great: ['Giỏi lắm!', 'Tuyệt vời, em làm được rồi!'],
      best: ['Hay lắm!', 'Chuẩn luôn!'],
      excellent: ['Rất tốt nè!', 'Em đi chắc tay quá!'],
      good: ['Được đó!', 'Cứ thế mà phát huy nhé!'],
      inaccuracy: ['Gần đúng rồi đó!', 'Hơi tiếc một chút thôi.'],
      mistake: ['Không sao, mình học từ lỗi này nhé.', 'Ối, tiếc ghê!'],
      miss: ['Ôi, cơ hội ngon vậy mà!', 'Lần sau mình chộp lấy nhé!'],
      blunder: ['Ôi không! Bình tĩnh nào.', 'Đừng buồn, ai cũng từng như vậy!'],
      book: ['Em thuộc bài ghê!', 'Khai cuộc đẹp lắm!'],
      forced: ['Chỉ có nước này thôi.', 'Đi vậy là đúng rồi.'],
    },
  },
  {
    id: 'khoa',
    name: 'Anh Khoa',
    title: 'Trẻ trung · hài hước',
    desc: 'Nói chuyện thoải mái, hay pha trò nhưng vẫn chỉ ra đúng chỗ cần sửa.',
    look: {
      skin: '#e8b48c',
      skinShade: '#c3875f',
      hair: '#1f1a17',
      hairStyle: 'spiky',
      beard: false,
      glasses: false,
      sweater: '#4f8a4b',
      sweaterDark: '#3b6d38',
      collar: '#3b6d38',
    },
    reactions: {
      brilliant: ['Ủa, đỉnh vậy luôn hả?!', 'Nước này phải đóng khung treo tường!'],
      great: ['Ngon lành cành đào!', 'Đối thủ chắc đang toát mồ hôi.'],
      best: ['Chuẩn không cần chỉnh.', 'Máy cũng gật gù đồng ý.'],
      excellent: ['Ngon!', 'Đi vậy là xịn rồi.'],
      good: ['Tạm ổn nha.', 'Không chê được.'],
      inaccuracy: ['Hơi lệch nhịp một xíu.', 'Gần trúng rồi đó bạn ơi.'],
      mistake: ['Ui, trượt chân rồi.', 'Cái này hơi "toang" nhẹ.'],
      miss: ['Quà dâng tận miệng mà không ăn!', 'Đối thủ tặng quà, bạn lại từ chối.'],
      blunder: ['Toang thật rồi!', 'Quân của bạn vừa đi nghỉ mát sớm.'],
      book: ['Học bài kỹ ghê ta.', 'Sách giáo khoa gọi tên bạn.'],
      forced: ['Hết đường lựa chọn.', 'Đi vậy là bắt buộc rồi.'],
    },
  },
  {
    id: 'ba',
    name: 'Ông Ba',
    title: 'Lão làng · nghiêm khắc',
    desc: 'Kỳ thủ lâu năm, nói ngắn gọn và thẳng thắn, đòi hỏi bạn tính toán kỹ.',
    look: {
      skin: '#eebd99',
      skinShade: '#c88d68',
      hair: '#d9d6d0',
      hairStyle: 'bald',
      beard: true,
      glasses: true,
      sweater: '#5b4a3c',
      sweaterDark: '#45372c',
      collar: '#e9e2d6',
    },
    reactions: {
      brilliant: ['Khá lắm. Hiếm ai thấy được nước này.', 'Nước của kỳ thủ thực thụ.'],
      great: ['Được. Có tính toán.', 'Nước có nghề.'],
      best: ['Đúng.', 'Phải thế chứ.'],
      excellent: ['Tốt.', 'Chấp nhận được.'],
      good: ['Tạm được.', 'Chưa tối ưu, nhưng được.'],
      inaccuracy: ['Thiếu chính xác.', 'Tính chưa đến nơi.'],
      mistake: ['Sai rồi.', 'Đi vội quá.'],
      miss: ['Bỏ lỡ cơ hội thắng.', 'Đối thủ sai mà không trừng phạt.'],
      blunder: ['Sai lầm nghiêm trọng.', 'Không được phép đi như vậy.'],
      book: ['Đúng sách.', 'Bài bản.'],
      forced: ['Buộc phải vậy.', 'Không còn đường khác.'],
    },
  },
];

export const DEFAULT_COACH: CoachId = 'minh';

export function getCoach(id: string | undefined | null): Coach {
  return COACHES.find((c) => c.id === id) ?? COACHES[0];
}

/** Pick a reaction for a move; `seed` (e.g. the ply) keeps the choice stable across re-renders. */
export function coachReaction(coach: Coach, verdict: Verdict, seed: number): string {
  const list = coach.reactions[verdict];
  return list[Math.abs(seed) % list.length];
}

export const CoachContext = createContext<Coach>(COACHES[0]);

export function useCoach(): Coach {
  return useContext(CoachContext);
}
