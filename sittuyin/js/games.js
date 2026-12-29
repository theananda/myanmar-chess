/* Sittuyin — famous games.
   k1965a–c: U Kyin Maung and Lawkadan U Tun Hla, "Saya-lut A-tat-thin
   Sit-bayin Kasa-ni" (1965), pp. 271–277.
   g1983b: Maung Maung Aye, "Myanma Yoya Sit-tuyin" (1989), pp. 126–127.
   g1924: Shwegyin U Bha's book (about 1924), chapter 15.
   The others: Peter Nicolaus, "Burmese Chess", The Chess Variant Pages
   https://www.chessvariants.org/oriental.dir/burmesechess.html
   Moves are written from-to; Red moves first. Every game is checked
   move by move against the rules engine. */
(function (root) {
  'use strict';
  root.SITTUYIN_GAMES = [
    {
      id: 'g1983',
      red: 'Tun Aung', black: 'Thein Zaw', year: 1983,
      event: { my: 'မြန်မာ့ချန်ပီယံပွဲ', en: 'Burmese Championship' },
      openRed: 'myinset', openBlack: { my: 'Myin Shin · မြင်းနှစ်ကောင် ယှဉ်ထား', en: 'Myin Shin · parallel horses' },
      result: '0–1',
      ending: { my: 'အနက်ဘက်၏ ၁၇ ကြိမ်မြောက် ရွှေ့ကွက်အပြီး အနီဘက် အရှုံးပေးသည်။ ရင်းမြစ်အရ အနီဘက်အတွက် သရေသည်ပင် အကောင်းဆုံး ဖြစ်နိုင်ခဲ့သည်။',
                en: 'Red resigned after Black\'s 17th move. The source says a draw was the best Red could have reached.' },
      fix: { my: 'ရင်းမြစ်တွင် အနက်ဘက် ဆင်နှင့် မြင်း အကွက်များ စာလုံးပေါင်းမှားနေ၍ ရွှေ့ကွက်များမှ ပြန်တွက်ထားသည် (ဆင် c6၊ f7 · မြင်း d7၊ e7)။ မောင်မောင်အေး ၏ စာအုပ် (၁၉၈၉) ပါ ပုံနှင့်လည်း ကိုက်ညီသည်။',
             en: 'The source has a typo in Black\'s elephant and horse squares; they are worked out from the moves (elephants c6, f7 · horses d7, e7). The diagram in Maung Maung Aye\'s book (1989) shows the same squares.' },
      setup: {
        red: { K: 'f2', G: 'e3', E: ['c2', 'f3'], N: ['e2', 'g3'], R: ['b1', 'd1'] },
        black: { K: 'c7', G: 'd6', E: ['c6', 'f7'], N: ['d7', 'e7'], R: ['e8', 'g8'] }
      },
      moves: 'h4-h5 g6-g5 f4-f5 d7-e5 d3-d4 e5-f3 f5-e6 f7-e6 f2-f3 d5-e4 g3-e4 c6-d5 e4-g3 f6-f5 g4-f5 e6-f5 d4-c5 d6-c5 c2-d3 g8-f8 f3-g2 f5-g4 d1-f1 e7-f5 g3-f5 g4-f5 e3-d2 d5-e4 d3-e4 e8-e4 e2-g3 e4-g4 f1-f5 f8-f5'
    },
    {
      id: 'g1986a',
      red: 'Thein Zaw', black: 'Maung Maung Latt', year: 1986,
      event: { my: 'ရန်ကုန်တိုင်း မြို့နယ်ပေါင်းစုံ ပြိုင်ပွဲ', en: 'Yangon Division townships tournament' },
      openRed: 'salin', openBlack: { my: 'Myin Set Pyin Kwet · မြင်းချင်းကာ', en: 'Myin Set Pyin Kwet · horses guard each other' },
      result: '1–0',
      ending: { my: 'အနီဘက်၏ ၂၅ ကြိမ်မြောက် ရွှေ့ကွက်အပြီး အနက်ဘက် အရှုံးပေးသည်။', en: 'Black resigned after Red\'s 25th move.' },
      fix: { my: 'ပွဲအမည်ကို မောင်မောင်အေး ၏ စာအုပ် (၁၉၈၉) အတိုင်း ဖော်ပြထားသည်။ Nicolaus ၏ စာမျက်နှာတွင် မြန်မာ့ချန်ပီယံပွဲဟု ဖော်ပြသည်။',
             en: 'The tournament is named as in Maung Maung Aye\'s book (1989). Nicolaus\'s page lists it as the Burmese Championship.' },
      setup: {
        red: { K: 'f2', G: 'e3', E: ['d2', 'f3'], N: ['c2', 'g3'], R: ['b1', 'd1'] },
        black: { K: 'c7', G: 'd6', E: ['c6', 'e7'], N: ['b6', 'd7'], R: ['d8', 'f8'] }
      },
      moves: 'h4-h5 g6-g5 f4-f5 a5-a4 b3-b4 c5-c4 f5-e6 e7-e6 c2-d4 d8-e8 d3-c4 b6-c4 d2-d3 c4-e5 d4-e6 e8-e6 e3-d4 e5-d3 d1-d3 d6-e5 b1-e1 d7-b6 g3-f5 b6-c4 d4-c5 d5-e4 f3-e4 e6-e8 f5-h6 e5-f4 h6-f5 f4-e3 e1-e3 c4-e3 c5-d6 c7-b6 f2-e3 e8-d8 c3-c4 b5-c4 d3-c3 f8-e8 c3-c4 d8-d7 e3-d4 e8-e6 e4-d5 b6-b5 d5-e6'
    },
    {
      id: 'g1986b',
      red: 'Thein Zaw', black: 'Chit Sein', year: 1986,
      event: { my: 'ရန်ကုန်တိုင်း ချန်ပီယံပွဲ', en: 'Yangon Division Championship' },
      openRed: 'hiddenking', openBlack: { my: 'Myin Set Pyin Kwet · မြင်းချင်းကာ', en: 'Myin Set Pyin Kwet · horses guard each other' },
      result: '1–0',
      ending: { my: 'အနီဘက်၏ ၂၂ ကြိမ်မြောက် ရွှေ့ကွက်အပြီး အနက်ဘက် အရှုံးပေးသည်။', en: 'Black resigned after Red\'s 22nd move.' },
      setup: {
        red: { K: 'c2', G: 'e3', E: ['b2', 'd2'], N: ['e2', 'f3'], R: ['f1', 'g1'] },
        black: { K: 'c7', G: 'd6', E: ['c6', 'f7'], N: ['b6', 'd7'], R: ['e8', 'f8'] }
      },
      moves: 'g4-g5 h6-g5 h4-g5 e6-e5 g5-f6 d5-e4 d3-e4 e5-f4 e3-f4 e8-e4 d2-e3 e4-e8 b2-c1 d7-f6 c1-d2 c6-d5 f3-g5 d5-e6 d2-d3 e6-f5 c2-d2 b6-d5 b3-b4 d5-e3 f4-e3 f6-d5 b4-c5 d5-e3 c5-d6 c7-d7 f1-b1 f7-f6 g5-h7 f8-f7 h7-f6 f7-f6 b1-b5 f6-d6 e2-d4 e3-d5 b5-b7 d5-c7 d4-f5'
    },
    {
      id: 'k1965a',
      red: 'Myin Htat', black: 'Myin Khwa', year: 1965, redMy: 'မြင်းထပ်', blackMy: 'မြင်းခွ',
      event: { my: 'ဦးကျင်မောင်နှင့် ဦးထွန်းလှ ၏ စာအုပ်ပါ နမူနာကစားကွက် (၁)', en: 'Sample game 1 in the book by U Kyin Maung and U Tun Hla' },
      openRed: 'uba', openBlack: { my: 'မြင်းခွ (Myin Khwa)၊ မင်းကြီး b6', en: 'Myin Khwa · straddling horses, king on b6' },
      result: '½–½',
      ending: { my: '၃၃ ကွက်အပြီးတွင် သရေဖြစ်သည်ဟု စာအုပ်က ဆိုသည်။', en: 'The book gives the game as a draw after 33 moves.' },
      fix: { my: 'စာအုပ်ပါ ၇ ကွက်မြောက်၌ e4 ဟု ရိုက်ထားသော်လည်း ထိုနေရာတွင် နယ်မရှိတော့သဖြင့် f4 နယ်ဟု ဖတ်ထားသည်။', en: 'At move 7 the book prints e4, but no pawn is left there, so it is read as the f4 pawn.' },
      setup: {
        red: { K: 'g2', G: 'e3', E: ['d2', 'g3'], N: ['f2', 'f3'], R: ['c1', 'e1'] },
        black: { K: 'b6', G: 'd6', E: ['c6', 'e7'], N: ['d7', 'f7'], R: ['e8', 'g8'] }
      },
      moves: 'e4-d5 c6-d5 c3-c4 d5-c6 c4-b5 c6-b5 d3-d4 g6-g5 h4-g5 h6-g5 d4-c5 d6-c5 f4-g5 f7-g5 f3-g5 g8-g5 d2-c3 e7-d6 f2-e4 g5-g8 b3-b4 a5-b4 a3-b4 c5-b4 c3-b4 b5-b4 e4-d6 e8-a8 c1-b1 a8-a4 e1-c1 g8-b8 c1-c4 b6-a5 c4-c7 d7-c5 e3-d4 c5-a6 c7-e7 a4-a2 g3-f2 e6-e5 d4-e5 f6-e5 e7-e5 a6-c5 d6-e4 b8-b5 e5-e8 c5-e4 e8-e4 b4-c5 b1-c1 a5-a6 g4-g4= c5-b6 g2-g3 b5-b2 f2-f3 b2-c2 c1-h1 b6-b5 e4-e6 c2-c6 e6-e8 a6-a5'
    },
    {
      id: 'k1965b',
      red: 'Myin Htat', black: 'Myin Khwa', year: 1965, redMy: 'မြင်းထပ်', blackMy: 'မြင်းခွ',
      event: { my: 'ဦးကျင်မောင်နှင့် ဦးထွန်းလှ ၏ စာအုပ်ပါ နမူနာကစားကွက် (၂)', en: 'Sample game 2 in the book by U Kyin Maung and U Tun Hla' },
      openRed: 'uba', openBlack: { my: 'မြင်းခွ (Myin Khwa)၊ မင်းကြီး b6', en: 'Myin Khwa · straddling horses, king on b6' },
      result: '½–½',
      ending: { my: 'အနီမြင်းက ချက်ကို ထပ်ခါထပ်ခါ ပေးသဖြင့် သရေ ဖြစ်သည်။', en: 'Drawn: the red horse gives check again and again.' },
      fix: { my: 'စာအုပ်ပါ မှားရိုက်ထားသော အကွက်နံပါတ်အချို့ကို ခုံပေါ်ရှိ အနေအထားနှင့် တိုက်၍ ပြင်ထားသည်။', en: 'A few misprinted squares in the book are corrected from the position on the board.' },
      setup: {
        red: { K: 'g2', G: 'e3', E: ['d2', 'g3'], N: ['f2', 'f3'], R: ['c1', 'e1'] },
        black: { K: 'b6', G: 'd6', E: ['c6', 'e7'], N: ['d7', 'f7'], R: ['e8', 'g8'] }
      },
      moves: 'g4-g5 d5-e4 d3-e4 e6-e5 g5-f6 e7-e6 f4-e5 d6-e5 e3-f4 e5-f6 b3-b4 a5-b4 a3-b4 c5-c4 d2-e3 g6-g5 h4-g5 h6-g5 g2-f1 g5-f4 g3-f4 e8-f8 f1-e2 f6-e5 f4-f5 e6-f5 e4-f5 f7-d6 e3-e4 e5-f4 c1-d1 b6-c7 e4-d5 c6-d5 d1-d5 f8-e8 e2-f1 e8-e1 f3-e1 g8-f8 e1-c2 c7-c6 d5-d1 d6-f5 f2-e4 f4-e5 f1-e2 f8-h8 d1-f1 f5-e7 c2-e3 h8-h4 e4-c5 d7-f6 f1-a1 h4-h2 e2-f3 h2-h3 f3-f2 e7-c8 a1-a6 c8-b6 a6-a7 e5-f4 e3-f5 f4-e5 a7-e7 h3-c3 e7-e6 c6-c7 f2-e2 b6-d5 c5-a6 c7-b7 a6-c5 b7-c7 c5-a6 c7-d8 e6-e5 c3-a3 a6-c5 d5-b4 e5-e7 b4-d5 c5-b7 d8-c8 b7-d6 c8-d8 d6-b7 d8-c8 b7-d6 c8-d8 d6-b7 d8-c8 b7-d6 c8-d8'
    },
    {
      id: 'k1965c',
      red: 'Myin Htat', black: 'Myin Khwa', year: 1965, redMy: 'မြင်းထပ်', blackMy: 'မြင်းခွ',
      event: { my: 'ဦးကျင်မောင်နှင့် ဦးထွန်းလှ ၏ စာအုပ်ပါ နမူနာကစားကွက် (၃)', en: 'Sample game 3 in the book by U Kyin Maung and U Tun Hla' },
      openRed: 'uba', openBlack: { my: 'မြင်းခွ (Myin Khwa)၊ မင်းကြီး b6', en: 'Myin Khwa · straddling horses, king on b6' },
      result: '½–½',
      ending: { my: 'ရထားချင်း လဲပြီးနောက် သရေဖြစ်သည်ဟု စာအုပ်က ဆိုသည်။', en: 'The book gives the game as a draw after the last chariots are traded.' },
      setup: {
        red: { K: 'g2', G: 'e3', E: ['d2', 'g3'], N: ['f2', 'f3'], R: ['c1', 'e1'] },
        black: { K: 'b6', G: 'd6', E: ['c6', 'e7'], N: ['d7', 'f7'], R: ['e8', 'g8'] }
      },
      moves: 'b3-b4 a5-b4 a3-b4 c5-c4 e3-d4 c4-d3 e4-e5 g6-g5 h4-g5 h6-g5 e5-d6 e7-d6 d4-c5 d6-c5 b4-c5 d7-c5 d2-d3 e6-e5 f4-e5 f6-e5 f3-d2 e8-a8 c1-a1 g8-e8 e1-h1 c5-a4 h1-c1 c6-c5 a1-b1 b6-c6 f2-h3 a4-b6 b1-a1 b6-a4 c1-c2 a4-b6 a1-a8 e8-a8 g3-f2 a8-a3 f2-e3 b6-a4 d2-f3 e5-e4 d3-e4 d5-e4 e3-e4 a4-c3 h3-g5 f7-g5 f3-g5 a3-a2 c2-a2 c3-a2'
    },
    {
      id: 'g1983b',
      red: 'Myo Nyunt', black: 'Thein Zaw', year: 1983, redMy: 'မျိုးညွန့်', blackMy: 'သိန်းဇော်',
      event: { my: 'ရန်ကုန်တိုင်း မြို့နယ်ပေါင်းစုံ ပြိုင်ပွဲ', en: 'Yangon Division townships tournament' },
      openRed: 'b_myinset', openBlack: { my: 'မြင်းယှဉ် (Myin Shin)', en: 'Myin Shin · parallel horses' },
      result: '½–½',
      ending: { my: 'အနီဘက်၏ ၃၀ ကြိမ်မြောက် ရွှေ့ကွက်အပြီး နှစ်ဘက် သရေ သဘောတူသည်။', en: 'The players agreed a draw after Red\'s 30th move.' },
      setup: {
        red: { K: 'f2', G: 'e3', E: ['d2', 'f3'], N: ['e2', 'g3'], R: ['b1', 'c1'] },
        black: { K: 'c7', G: 'd6', E: ['c6', 'f7'], N: ['d7', 'e7'], R: ['e8', 'g8'] }
      },
      moves: 'd3-d4 d5-e4 f3-e4 e6-e5 f4-e5 f6-e5 d4-c5 d6-c5 b3-b4 c5-d6 d2-d3 a5-b4 a3-b4 f7-e6 c3-c4 b5-c4 d3-c4 e8-b8 e2-c3 d7-b6 e4-d3 c7-d7 g3-e4 g8-f8 f2-e2 c6-d5 c4-d5 e6-d5 e4-d2 f8-c8 c3-a2 d7-e6 d3-e4 d5-e4 d2-e4 b6-d5 a2-c3 d5-b4 c1-f1 b4-d5 b1-b8 c8-b8 f1-a1 b8-b6 a1-a8 d5-c3 e4-c3 d6-c5 a8-e8 b6-d6 c3-e4 d6-c6 e8-h8 c5-d4 h8-h6 d4-e3 e4-g5 e6-d5 h6-h7'
    },
    {
      id: 'g1924',
      red: 'U Sein Han', black: 'U Hmat', year: 1924,
      redMy: 'စမ်းချောင်း ဦးစိန်ဟန်', blackMy: 'ပုသိမ် ဦးမှတ်',
      yearLabel: { my: '၁၉၂၄ ခန့်', en: 'about 1924' },
      event: { my: 'ဦးဘ ၏ စာအုပ်ပါ အခြေခံ နမူနာပွဲ (အခန်း ၁၅)', en: 'Demonstration game in U Bha\'s book (chapter 15)' },
      openRed: 'uba', openBlack: { my: 'မြင်းခွ (Myin Khwa)', en: 'Myin Khwa · straddling horses' },
      result: '½–½',
      ending: { my: 'အနက်ဘက်၏ နယ်တစ်ကောင် စစ်ကဲ ဖြစ်လာပြီးနောက် နှစ်ဘက်လုံး မနိုင်နိုင်တော့သဖြင့် သရေပွဲ ဖြစ်သည်။', en: 'After a black pawn becomes a new general, neither side can force a win and the game is drawn.' },
      fix: { my: 'စာအုပ်ပါ အကွက်နံပါတ်များကို ဤအက်ပ်၏ ကစားကွက်အညွှန်းသို့ ပြောင်းထားသည်။ စကင်ဖတ်ရာ မသဲကွဲသော နံပါတ်အချို့ကို စာအုပ်ပုံများနှင့် တိုက်၍ ပြင်ထားသည်။ မောင်မောင်အေး ၏ စာအုပ် (၁၉၈၉) စာမျက်နှာ ၁၃၆–၁၄၄ တွင်လည်း ဤရွှေ့ကွက်များကို ရှင်းလင်းချက်များနှင့် ပြန်ဖော်ပြထားသည်။', en: 'The book numbers the squares 1–64; they are shown here in the app\'s a–h notation. A few unclear digits in the scan were checked against the book\'s diagrams. Maung Maung Aye\'s book (1989) gives the same moves with comments on pages 136–144.' },
      setup: {
        red: { K: 'g2', G: 'e3', E: ['d2', 'g3'], N: ['f2', 'f3'], R: ['c1', 'e1'] },
        black: { K: 'c7', G: 'd6', E: ['c6', 'e7'], N: ['d7', 'f7'], R: ['e8', 'g8'] }
      },
      moves: 'g4-g5 e6-e5 g5-f6 e7-e6 e4-d5 c6-d5 f4-e5 d6-e5 d3-d4 c5-c4 d4-e5 e6-e5 f3-e5 d7-e5 e3-d4 e5-d7 a3-a4 b5-a4 b3-c4 d5-c4 g3-f4 d7-f6 f4-e5 f6-h5 d2-d3 c4-d3 f2-d3 g6-g5 d3-c5 c7-c6 c5-a4 g5-h4 g2-f2 f7-g5 f2-e3 g8-f8 e3-d3 g5-f3 e1-e3 h5-g7 c1-b1 f3-e5 d4-e5 e8-b8 b1-g1 g7-f5 g1-g6 c6-b5 e3-e4 f8-d8 d3-c2 d8-g8 g6-f6 g8-f8 f6-f8 b8-f8 c2-b3 f5-g3 e4-c4 f8-f1 c4-c5 b5-a6 b3-c4 g3-e4 c5-c6 a6-b7 c6-h6 f1-a1 a4-b2 a1-a3 e5-d4 b7-c7 b2-d3 c7-d7 d3-f4 h4-h3 f4-d5 e4-d6 c4-d3 a3-a1 d5-e3 h3-h2 d4-e5 d6-f7 h6-h5 h2-h1 d3-e4 a1-e1 e5-d4 h1-g2= e4-d5 g2-f3 h5-h7 d7-e7 h7-h4 f7-g5 h4-f4 e1-g1 d5-c6 f3-e4 d4-e5 e7-e6 e5-f6 g5-h7 f4-e4 e6-f6 e4-a4 g1-g5'
    }
  ];
})(typeof self !== 'undefined' ? self : this);
