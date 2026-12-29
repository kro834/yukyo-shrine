/** 心得: the eight rules of the house. Each stays dim in the book until the player has lived it. */
export type LessonId='bead'|'lantern'|'light'|'steps'|'chase'|'bell'|'offer'|'last';
export const LESSONS:readonly {id:LessonId;title:string;line:string}[]=[
 {id:'bead',title:'勾玉',line:'青六つ、赤二つ、金一つ。どれかを揃えて祭壇へ。'},
 {id:'lantern',title:'辻行灯',line:'炎の数だけ、その辻に勾玉がある。傾きは次の辻を指す。'},
 {id:'light',title:'灯り',line:'灯りは道を写し、影に見られる。消せば、勾玉が襖に滲む。'},
 {id:'steps',title:'足音',line:'走る音と破る襖は響く。歩けば聞こえない。影は音を立てない。'},
 {id:'chase',title:'追跡',line:'角を曲がり、襖を閉めて視線を切れ。暗がりで止まれば忘れる。'},
 {id:'bell',title:'鐘',line:'余韻が聞こえたら離れろ。鳴ると、そこへ影が集まる。'},
 {id:'offer',title:'奉納',line:'捧げた勾玉は失わない。持つ勾玉は、捕まればその場に落ちる。'},
 {id:'last',title:'最後の影',line:'揃えば一体が目を覚ます。輪の中で三つ息を耐え、封門をくぐれ。'},
];
/** Words the house does not use: foreign names of its own things, words of a machine, and the marks of one maker's pad. */
export const BANNED=/敵|追手|異形|バースト|フラッシュ|時間停止|警戒度|ダッシュ|クールダウン|リチャージ|ミッション|ゲームオーバー|[〇○×△□]|\p{Extended_Pictographic}/u;
