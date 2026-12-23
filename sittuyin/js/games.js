/* Sittuyin — famous games.
   Source: Peter Nicolaus, "Burmese Chess", The Chess Variant Pages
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
      fix: { my: 'ရင်းမြစ်တွင် အနက်ဘက် ဆင်နှင့် မြင်း အကွက်များ စာလုံးပေါင်းမှားနေ၍ ရွှေ့ကွက်များမှ ပြန်တွက်ထားသည် (ဆင် c6၊ f7 · မြင်း d7၊ e7)။',
             en: 'The source has a typo in Black\'s elephant and horse squares; they are worked out from the moves (elephants c6, f7 · horses d7, e7).' },
      setup: {
        red: { K: 'f2', G: 'e3', E: ['c2', 'f3'], N: ['e2', 'g3'], R: ['b1', 'd1'] },
        black: { K: 'c7', G: 'd6', E: ['c6', 'f7'], N: ['d7', 'e7'], R: ['e8', 'g8'] }
      },
      moves: 'h4-h5 g6-g5 f4-f5 d7-e5 d3-d4 e5-f3 f5-e6 f7-e6 f2-f3 d5-e4 g3-e4 c6-d5 e4-g3 f6-f5 g4-f5 e6-f5 d4-c5 d6-c5 c2-d3 g8-f8 f3-g2 f5-g4 d1-f1 e7-f5 g3-f5 g4-f5 e3-d2 d5-e4 d3-e4 e8-e4 e2-g3 e4-g4 f1-f5 f8-f5'
    },
    {
      id: 'g1986a',
      red: 'Thein Zaw', black: 'Maung Maung Latt', year: 1986,
      event: { my: 'မြန်မာ့ချန်ပီယံပွဲ', en: 'Burmese Championship' },
      openRed: 'salin', openBlack: { my: 'Myin Set Pyin Kwet · မြင်းချင်းကာ', en: 'Myin Set Pyin Kwet · horses guard each other' },
      result: '1–0',
      ending: { my: 'အနီဘက်၏ ၂၅ ကြိမ်မြောက် ရွှေ့ကွက်အပြီး အနက်ဘက် အရှုံးပေးသည်။', en: 'Black resigned after Red\'s 25th move.' },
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
      id: 'g1924',
      red: 'U Sein Han', black: 'U Hmat', year: 1924,
      redMy: 'စမ်းချောင်း ဦးစိန်ဟန်', blackMy: 'ပုသိမ် ဦးမှတ်',
      yearLabel: { my: '၁၉၂၄ ခန့်', en: 'about 1924' },
      event: { my: 'ဦးဘ ၏ စာအုပ်ပါ အခြေခံ နမူနာပွဲ (အခန်း ၁၅)', en: 'Demonstration game in U Bha\'s book (chapter 15)' },
      openRed: 'uba', openBlack: { my: 'မြင်းခွ (Myin Khwa)', en: 'Myin Khwa · straddling horses' },
      result: '½–½',
      ending: { my: 'အနက်ဘက်၏ နယ်တစ်ကောင် စစ်ကဲ ဖြစ်လာပြီးနောက် နှစ်ဘက်လုံး မနိုင်နိုင်တော့သဖြင့် သရေပွဲ ဖြစ်သည်။', en: 'After a black pawn becomes a new general, neither side can force a win and the game is drawn.' },
      fix: { my: 'စာအုပ်ပါ အကွက်နံပါတ်များကို ဤအက်ပ်၏ ကစားကွက်အညွှန်းသို့ ပြောင်းထားသည်။ စကင်ဖတ်ရာ မသဲကွဲသော နံပါတ်အချို့ကို စာအုပ်ပုံများနှင့် တိုက်၍ ပြင်ထားသည်။', en: 'The book numbers the squares 1–64; they are shown here in the app\'s a–h notation. A few unclear digits in the scan were checked against the book\'s diagrams.' },
      setup: {
        red: { K: 'g2', G: 'e3', E: ['d2', 'g3'], N: ['f2', 'f3'], R: ['c1', 'e1'] },
        black: { K: 'c7', G: 'd6', E: ['c6', 'e7'], N: ['d7', 'f7'], R: ['e8', 'g8'] }
      },
      moves: 'g4-g5 e6-e5 g5-f6 e7-e6 e4-d5 c6-d5 f4-e5 d6-e5 d3-d4 c5-c4 d4-e5 e6-e5 f3-e5 d7-e5 e3-d4 e5-d7 a3-a4 b5-a4 b3-c4 d5-c4 g3-f4 d7-f6 f4-e5 f6-h5 d2-d3 c4-d3 f2-d3 g6-g5 d3-c5 c7-c6 c5-a4 g5-h4 g2-f2 f7-g5 f2-e3 g8-f8 e3-d3 g5-f3 e1-e3 h5-g7 c1-b1 f3-e5 d4-e5 e8-b8 b1-g1 g7-f5 g1-g6 c6-b5 e3-e4 f8-d8 d3-c2 d8-g8 g6-f6 g8-f8 f6-f8 b8-f8 c2-b3 f5-g3 e4-c4 f8-f1 c4-c5 b5-a6 b3-c4 g3-e4 c5-c6 a6-b7 c6-h6 f1-a1 a4-b2 a1-a3 e5-d4 b7-c7 b2-d3 c7-d7 d3-f4 h4-h3 f4-d5 e4-d6 c4-d3 a3-a1 d5-e3 h3-h2 d4-e5 d6-f7 h6-h5 h2-h1 d3-e4 a1-e1 e5-d4 h1-g2= e4-d5 g2-f3 h5-h7 d7-e7 h7-h4 f7-g5 h4-f4 e1-g1 d5-c6 f3-e4 d4-e5 e7-e6 e5-f6 g5-h7 f4-e4 e6-f6 e4-a4 g1-g5'
    }
  ];
})(typeof self !== 'undefined' ? self : this);
