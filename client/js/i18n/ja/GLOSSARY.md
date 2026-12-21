# 用語集: English → 日本語 (ja)

One glossary for the whole game: the page's own words (`page.js`), the interface code (`main.js`,
`game1.js`, `game2.js`, `panels.js`, `screens.js`), the core's words (`core-01.js` … `core-10.js`)
and the later files (`fix-*.js`, `drawn.js`, `numbers.js`, `policy.js`). Every file uses these
words: one term, one rendering. Where the batches differed, the choice made is written in the
notes ("was …").

Style: buttons, labels and headings are short noun or verb phrases with no trailing 。; help text
is です・ます. Full-width punctuation in sentences (、。「」（）：？), half-width digits and Latin
letters, no space between Japanese and Latin text. A button or screen named in running text goes
in 「」 (「マルチプレイ」→「このデバイスでホスト」); inside a numbered element (bold) it stands bare.
A path through menus is written with →. "Pellagos" stays in Latin letters. Keyboard keys, example
codes, addresses and file names are never translated.

Registers: help, explanations and system notices are です・ます; event banners in the game (what
happens to you, what the war does) are short plain style (〜した／〜だ); what folk say keeps
their own voice. Counts are written {0}/{1} with a half-width slash (痕跡{0}/{1}, {0}/{1}人が参加中);
plain "{0} of {1}" (bytes downloaded) is {0} / {1}; a full-width ／ only joins alternatives
(歩く／走る). Seconds and hours are 秒 and 時間, never s or h; m, km, ms and MB stay. Towns',
gods' and people's names of the world (Bellhaven, Sar Mordal, Harrowstone, Lunara, Aurelia,
Vharzul, Ashkhar, Ashmaw, Vorgash, the orc clans Ashfang, Ironjaw, Bloodtusk, Gravemaw, Oculus)
stay in Latin letters; a place's title is translated round the name (Sar Mordalの塔). No
full-width space after ？ or ！ or between sentences, and none round a slot.

More registers, settled over the core's files:

- What the host refuses and tells (`core/host.js`, the banners) is plain, as the banners are
  (〜できない／〜だ／〜しよう). A note in a panel on why a spell or an action can't be used is
  です・ます, as the panels are.
- The bestiary's lore is a hunter's field notes, plain だ・である throughout; a sign is a noun
  phrase with no 。 (it fills 「痕跡：{0}。」). The bestiary's own frames stay です・ます.
- A material's description is terse plain flavour text; what a draught, charm, spell or
  legendary effect does is です・ます. Gods' stories are plain literary style; their sayings are
  spoken blessings.
- A ruler's and a steward's requests are plain and commanding; the guild's notices are です・ます
  and begin 「求む：」; news is plain 〜した; progress lines are 〜よう.
- Talk keeps each speaker's voice (the crier わし／〜ておる, the receptionist bright です・ます,
  adventurers rough plain あんた, the jeweller refined polite). A sentence that fills another
  speaker's line (`{fullWhy}`, `{trustWords}`) is in the adventurer's rough plain voice, with no
  俺 or 私 in it.

Slots:

- A people's adjective in a slot is the bare name (エルフ, オーク), no の: the sentence writes
  {0}の…. So is "whose" in the page's battle words (`the {0}'`, `{0}'s##whose, by name`,
  `the {0}##whose, by a people's adjective` are all bare {0}, and the frames write {0}の予備隊).
- The news' possessive alone carries its の (`{0}'` and `{0}'s` are {0}の): its sentences write
  {0}軍勢, {0}野営地, {0}補給所 with none of their own.
- Compass words are bare (北, 北東 …; `near##which way` is 近く); every frame adds its particle
  ({way}へ, {town}の{dir}, {1}に{0}).
- Number words are digits everywhere (`one` … `twelve` are 1 … 12, `no##none of them` is 0); the
  bestiary's carry their counter (2体の). Only a tavern's name counts in words (三つの猪亭).
- Title and name are written name first ({1}{0}: Varro隊長, Aldric領主). A god and what they're
  called is the title then the name (暁の母Aurelia), and titles are bare noun phrases.
- So many of a thing is the name, then ×count (鉄のインゴット×3).
- Where a fortification stands is a noun phrase ({0}の手前, 国境, {0}のそば); the sentence adds
  の or に. `{foes}` ends its sentence (相手は、{foes}。), so 今のところいない reads there too.
- A name in a hell's levels, a god's epithet or an order's inner name stands in 「」 in running
  text (「破口」, 「奈落」, 「虚ろなる者」, 「黒の聖歌隊」) and bare as a label or inside a
  title (奈落の主, 破口の猟犬).

## Title screen and navigation

| English | 日本語 | Notes |
| --- | --- | --- |
| the title / title page | タイトル画面 | Button "Back to the title" → タイトルに戻る. |
| Continue | つづきから | |
| New character / A new character | 新しいキャラクター | |
| Make your character | キャラクター作成 | Steps: 見た目 / 武器 / 名前. |
| Begin | はじめる | |
| Suggest (a name) | おまかせ | |
| Random | ランダム | |
| Characters on this device | このデバイスのキャラクター | Same words wherever a sentence cites it. |
| Worlds on this device | このデバイスのワールド | "A world from this device" (a choice) → このデバイスのワールドから. |
| Worlds on this server | このサーバーのワールド | |
| Multiplayer | マルチプレイ | "About Multiplayer" → マルチプレイについて. |
| About / About Pellagos | ゲームについて / Pellagosについて | |
| You (the player's page) | プレイヤー情報 | "あなた" would not read as a screen name. |
| Language | 言語 | |
| Debug mode / Debug log / Debug | デバッグモード / デバッグログ / デバッグ | |
| Back / Back to X | 戻る / Xに戻る | |
| Not now / Don't show again | あとで / 今後表示しない | |
| Go / Go in / Go in now | 進む / 入る / 今すぐ入る | |
| Try again | もう一度試す | |
| device | デバイス | Apple's and Google's term. "computer" → コンピュータ; "phone" → スマートフォン. |
| Home Screen | ホーム画面 | Apple's term. "Add to Home Screen" → ホーム画面に追加. |
| Share (system menu) / Share… | 共有 / 共有… | |
| full screen | フルスクリーン | |
| Export / Export all | 書き出し (書き出す) / すべて書き出す | |
| Import from a file | ファイルから読み込む | "Brought in" (the result's heading) → 読み込み結果. |
| save (the game's) | セーブ | "Your saves" → セーブデータ. |
| Delete / Keep | 削除 / 残す | "Delete it for good" → 完全に削除. |
| kept (characters, worlds on this device) | 保存されている | "Up to {0} are kept" → {0}人/個まで保存できます. Characters count 人, worlds and servers 個. |
| kept by a world (heroes a server world keeps) | 預かる (預かっています) | サーバーが預かる. |
| bring in (from a file) / Not brought in | 読み込む / 読み込めませんでした | |
| Rename | 名前を変更 | |
| seed | シード値 | |
| character maker | キャラクター作成画面 | Its sliders: Build 体格, Physique 体つき, Body (a man's build to a woman's) 体型, Heritage ルーツ, Between 中間. |
| Carry on (a world's card) | つづける | |
| here now / been here before / new here | ここに滞在中 / 訪問済み / 初訪問 | A character's tag in a world's list. "visitor" → 訪問者. |
| Clear / Cleared. | 消去 / 消去しました。 | |
| Undo | 元に戻す | |
| More / Fewer (how many) | 増やす / 減らす | |
| More (show more) / Less | もっと見る / たたむ | The follower's card. Named in a sentence: 「もっと見る」. |
| loading labels | 〜しています（{0}/{1}） | 大地を形づくっています, 町を建てています… |

## The game's screens and HUD

| English | 日本語 | Notes |
| --- | --- | --- |
| Menu / Paused / Resume | メニュー / ポーズ中 / 再開 | "Back to Paused" → ポーズ画面に戻る. |
| Game options | ゲーム設定 | "Options" (About's heading) → 設定. |
| Spellbook | 呪文書 | With its key: 呪文書（B）. |
| Journal | 日誌 | |
| Pack | 持ち物 | Never バッグ / インベントリ. Its 40 "slots" → スロット. "Carried" → 所持品 / 所持{0}. |
| Party | パーティ | Players only. "Party menu" → パーティメニュー; "party chat" → パーティチャット. |
| follower | 従者 | Anyone hired, summoned, raised or tamed. Never 仲間 for the term (仲間 only in loose prose: "hire companions" → 仲間を雇い). "raise the dead" → よみがえらせる (not 蘇). |
| Dismiss (a follower) / Remove (from a party) | 外す (仲間から外す) | "Keep them" → このままにする. Named in a sentence: 「外す」. |
| mercenary / hired adventurer | 傭兵 / 雇った冒険者 | |
| minimap / map / world map | ミニマップ / マップ / ワールドマップ | Never 地図, a shared map and the war table's too. |
| compass | コンパス | Its "N" → 北. |
| Key (a map's legend) | 凡例 | Not キー, which is a world's key or a keyboard key. |
| war table | 作戦卓 | |
| marker / pin | マーカー / ピン | "Take it away" → 外す (never 削除 / 消す). |
| ping (the map) | マップ上の位置を知らせる | Done: 知らせました. "share pings" → マップで知らせた位置を共有. |
| {0} away | 距離{0} | With a way: {1}に{0}. |
| Wizard's Walk | 魔術師の歩み | A spell's name. |
| Zoom in / Zoom out | 拡大 / 縮小 | "Zoom buttons" → ズームボタン. |
| Action Wheel / action wheels | アクションホイール | A wheel's "slice" → 区画; its "other side" → 裏面. Short: ホイール, ホイール1 / ホイール2; "Which side" → どの面. |
| Action Bar | アクションバー | "Action Bar 1 / 2" → アクションバー1 / 2; a bar's place → スロット. |
| Swap Bar | バー切り替え | |
| Always show / Six across | 常に表示 / 6つ並べる | |
| tap / double-tap / hold | タップ / ダブルタップ / 長押し | "(held)" → （長押し）; "{0} held" → {0}長押し. |
| flick / swipe / drag / pinch | フリック / スワイプ / ドラッグ / ピンチ | |
| thumb stick (on screen) | バーチャルスティック | A controller's sticks → 左スティック / 右スティック. |
| target / set on (a foe) | 標的 / 標的にする | "target lock" → ターゲットロック. |
| enemy / foe | 敵 | |
| Stash | 倉庫 | Never 保管庫. Its "tab" → タブ; "Put in the stash" → 倉庫に預ける; "Take out" → 取り出す; "Stow alike" → 同種を預ける. |
| Sort | 整頓 | |
| Bestiary | 魔物図鑑 | Its entries are still 生き物 ("All creatures" → すべての生き物). "Mastered" (a creature) → 熟知; Unknown / Seen → 不明 / 目撃済み; "slain" → 討伐. |
| the journal's pages | 戦の任務 / 頼まれごと / 聞いた噂 / 宝探し / 足取り / 月の道 / 伝説 / 文書 | War missions, Requests, Heard tell, Treasure hunts, Trails, Moon roads, Legends, Writings. Named in a sentence: 日誌の「文書」. |
| Your people / Your company / Your roll | あなたの種族 / あなたの一行 / 去った者たち | The journal's headings. |
| Messages / Lately | メッセージ / 最近の出来事 | |
| Players / Chat (the party menu's tabs) | プレイヤー / チャット | Named in a sentence: 「プレイヤー」タブ. |
| To (who to say it to) | 宛先 | Named in a sentence: 「宛先」. |
| Shout / Area (chat channels) | シャウト / エリア | Never 叫び / 周辺. "You shout" → あなた（シャウト）; "to the area" → （エリアへ）. |
| ready check | 準備確認 | "Not ready" → まだ. |
| away (AFK) | 離席中（AFK） | The short tag "AFK" → 離席中. |
| ring of panels | パネルリング | |
| Do it (the "do" action) | 行動する | |
| pad prompts | 話す / 取引 / 戦う / 拾う / 通る / 読む / 祈る / 開ける | Talk, Trade, Fight, Pick up, Go through, Read, Pray, Open. |
| Abilities / Emotes / Items | アビリティ / エモート / アイテム | |
| abilities | 強打 / 狙い撃ち / 盾打ち / 挑発 / 鬨の声 / 離脱 | Power strike, Aimed shot, Shield bash, Taunt, War cry, Slip away. |
| floating battle words | ミス / 治癒 / 逃走 / 回避 / 遮蔽 / 防御 / 無効 / 抵抗 / 鎮静 / 挑発 / 凍結 / スタン / ダウン / 息切れ | Miss, Cured, Flees, Dodged, Cover, Blocked, Immune, Resisted, Calmed, Taunted, Frozen, Stunned, Knocked down, Out of breath. |
| Paused (the game is) | ポーズ | "the game's paused" → ゲームをポーズしました, never 一時停止. |

## The world of the game

| English | 日本語 | Notes |
| --- | --- | --- |
| people(s) | 種族 | |
| humans / elves / dark elves | 人間 / エルフ / ダークエルフ | |
| cat folk / lizard folk / orcs | 猫人族 / 蜥蜴人族 / オーク | |
| the world (in the story) | 世界 | ワールド is a world you host, join or save. |
| the wilds | 荒野 | |
| land (a world's) | 大地 | "its land's seed" → シード値. |
| ruler | 君主 | "keep" → 居城 (never 天守); a people's "seat" → 本拠地. |
| standing | 名声 | |
| rank (among one's people) | 位 | "rolls" → 名簿. |
| rank (the guild's) / merit / card | ランク / 功績 / ギルドカード | Never 階級. The ranks are the metals' own words, 銅 / 鉄 / 青銅 / 銀 / 金 / ミスリル (Copper … Mithril; was カッパー, アイアン, ブロンズ, シルバー, ゴールド): Iron, Bronze, Silver and Gold are one key each with the metal a thing is made of. Said as 銅ランク. "Not registered" → 未登録; "branch" → 支部; the guild's desk or counter → 受付; receptionist → 受付係; quest board → 依頼掲示板 (掲示板); its healers → 治療師; a follower's keep there → 療養費. A fifth off → 2割引き. |
| bounty | 賞金 | Was 懸賞金 / 懸賞. The guild's on soldiers, and on a rare foe. |
| the guild's mage / warrior / ranger / rogue | 魔術師 / 戦士 / レンジャー / ローグ | Was 野伏 for ranger. 盗賊 is "bandit". |
| a hired adventurer's calling: warrior / ranger / rogue / mage / cleric | 戦士 / レンジャー / ローグ / 魔術師 / 僧侶 | `core/followers.js` `CALLING_WORDS`. A title or calling `##a woman` (`app/titles.js`) is said as it's said of anyone. |
| colours in the character maker | katakana, as cosmetics and hair dye name them: ポーセリン / フェア / ライト / ミディアム / オリーブ / タン / ブラウン / ダーク / ディープ; ヘーゼル / アンバー; ブラック / ダークブラウン / オーバーン / ブロンド / プラチナ / ローズ | Each is keyed by what it's the colour of (`Light##a colour of skin`): never 灯り (the spell) or 黒き (a dungeon's name). Another people's own tones: 色合い1, 色合い2 … |
| a count of places | {0}か所 | Towns and works held: 町{0}か所と生産拠点{1}か所. Never {0}つ with a slot: つ counts only to nine. |
| adventurers' guild | 冒険者ギルド | |
| contract (the guild's) | 依頼 | |
| request (from folk) | 頼まれごと | Never 依頼. Its ends: done / failed / given up / came to nothing → 達成 / 失敗 / 断念 / 立ち消え; the button "Give up" → 諦める. |
| portal / fare | ポータル / 通行料 | "Step through" → くぐる; "Stay" → とどまる. |
| tavern / smithy, smith / temple / shop | 酒場 / 鍛冶屋 / 神殿 / 店 | |
| shrine | 祠 | 神殿 is the temple. |
| town hall / barracks / market square | 町役場 / 兵舎 / 市場の広場 | Never 庁舎. |
| capital / city / town / village | 首都 / 都市 / 町 / 村 | |
| crier / reeve / messenger / envoy | 触れ役 / 代官 / 伝令 / 使節 | "brief" → 状況を伝える; "escort" → 護衛. |
| pedlar / hunter | 行商人 / 狩人 | |
| health / hit points / stamina | 体力 / 体力 / スタミナ | "Heals {0} hit points" → 体力を{0}回復します. |
| healing draught | 回復薬 | "draughts" (a shop's) → 薬. |
| loot | 戦利品 | |
| Auto-snag | 自動回収 | "Take everything" → すべて拾う. |
| gear / armour / gold | 装備 / 防具 / ゴールド | |
| tome | 魔導書 | Teaches a spell. Not 呪文書 (the Spellbook). |
| scroll / charm | 巻物 / 護符 | "Scroll of Safety" → 安全の巻物; "Tome of X" → Xの魔導書. A charm's "good" → 効果. |
| common … legendary | コモン … レジェンダリー | "How rare" → レア度; "What kind" → 種類. |
| make (how well made) | 品質 | Fine / Masterwork / Rare / Very rare / Legendary / Unique → ファイン / マスターワーク / レア / ベリーレア / レジェンダリー / ユニーク, a katakana series with コモン. "a make finer" → 1段階上の品質. |
| spell / school / element | 呪文 / 系統 / 属性 | fire, earth, air, water → 火、地、風、水. |
| Vigor / Stun | 活力 / スタン | Spells' names. |
| Summon / Zombify / Light | 召喚 / ゾンビ化 / 灯り | A player's "summons" → 召喚; "Resist" → 拒む. |
| Cure (the spell) / cure / Heals / Buffs | 治療 / 治療する / 回復 / 強化 | "Buff all" → 全強化; "Buffing" → 強化中; the floating word "Cured" → 治癒. |
| healing spells | 活力 / 傷癒し / 鎮傷 / 再生 / 星界の癒し | Vigor, Mend Wounds, Detraumatize (was 外傷治癒 in the goods), Renewal, Astral Heal. |
| fire spells | 燃焼 / 火球 / 爆炎 / 炎包み / 火の海 / 業火 / 地獄の炎 | Burn … Hellfire. "hellfire" is 地獄の炎 wherever it's said (was 地獄の業火). |
| earth spells | 地鳴り / 岩砕き / 砕石 / 地の抱擁 / 地震 / 強酸 / 崩壊 | Rumble … Disintegrate (not 分解, which is Break down). |
| air spells | 風刃 / 砂塵 / 電撃 / 稲妻 / 落雷 / 竜巻 / 電離 | Hurt … Ionize. |
| water spells | 熱湯 / 水弾 / 蒸気爆発 / 沸血 / 氷刃 / 腐敗 / 絶対零度 | Blister … Absolute Zero. |
| Resist Fire / Water / Air / Earth / Magic / Poison / Disease | 耐火 / 耐水 / 耐風 / 耐地 / 耐魔 / 耐毒 / 耐病 | Was 火への抵抗 … in the goods. A spell named in a sentence stands in 「」. |
| Cure Poison / Cure Disease / Lift Curse / Quench / Staunch / Unbind / Embolden | 解毒 / 病気治療 / 解呪 / 消火 / 止血 / 解縛 / 鼓舞 | |
| other spells | テレポート / 剛力 / 反射 / 透明化 / 帰還の言葉 / 浮遊 / 恐怖 / 金縛り / 爆発 / 変身 / 誘引 / 慣性障壁 / 見極め / 猛り / 鎮静 / 吸血 / 毒 | Teleport, Swole, Reflect, Invisibility, Word of Recall, Levitate, Fear, Hold, Explosion, Polymorph, Attraction, Inertial Barrier, Evaluate, Surge, Pacify, Vampirism, Poison. Prismatic Fire … → プリズムの火 / 地 / 風 / 水. |
| skills | 白兵 / 射撃 / 持久力 / 体術 / 統率 / 話術 / 商い | Blade, Marksman, Endurance, Evasion, Command, Talk, Trade (was 取引: 取引 is trading). 回避 stays the Dodge stat. |
| a follower's traits / bynames | 頑健 / 獰猛 / 沈着 / 軽快 / 剛毅 / 誓約 / 疲れ知らず / 必殺 / 幸運 / 機敏; 恐れ知らず / 冷厳 / 不屈 / 血染め; X-bane → X殺し | Shown as 「…」 in speech. |
| boons / a shrine's gifts | 十分な休息 / 余韻 / 研ぎ澄まされた刃 / 祝福 | Well rested, Afterglow, A keen edge, Blessed. |
| Hexes / tier (a school's) / Cooldown / cast in | 呪詛 / ティア / クールダウン / 詠唱 | "Level {0} of 5" → レベル{0}/5; "Not yet learnt" → 未習得; a school "Mastered" → 極めました. |
| Prismatic sigil / chain / piece / Prismatic Destruction | プリズムの印章 / 連鎖 / かけら / 「プリズムの破壊」 | |
| a friend (a spell's target) | 味方 | フレンド only for multiplayer friends. |
| skill ranks | 未経験 / 修練者 / 熟練者 / 古強者 / 達人 / 伝説 | Untried, Trained, Adept, Veteran, Master, Legend ("Hexes: Adept" → 呪詛：熟練者). A mercenary's "veteran" is 古強者 too. |
| experience / Might | 経験値 / 戦力 | |
| elite / cache / brigand | エリート / 隠し財宝 / 山賊 | |
| hoard / chest / relic / treasure | 財宝 / 宝箱 / 遺物 / 宝 | "treasure hunt" → 宝探し; "Search the circle" → 円の中を探そう. "share" (of loot) → 取り分. |
| weapons | 剣、杖、ワンド、グリモワール、ウォーハンマー、弓、スパイクガントレット、スパイクブーツ | sword, staff, wand, grimoire, war hammer, bow, spiked gauntlets, spiked boots. |
| duel | 決闘 | |
| War messengers | 戦の伝令 | |
| Counsel it / Orders | 進言する / 指令 | The ruler's building screen and the war table. "Already counselled" / "Counselled" → 進言済み; orders taken, "So be it" → 仰せのままに。 |
| creature | 生き物 | Never クリーチャー. |
| lair / den | ねぐら / 巣 | page.js fixed "Wolves' den" → 狼の巣; a dungeon master's or a great beast's lair is ねぐら. "tracked home" → 巣を突き止めた. "ants' nests" → 蟻の巣. |
| tracks / sign (a creature's) / trail | 足跡 / 痕跡 / 足取り | "{0} signs read" → 痕跡{0}件を解読. |
| thread (a chain of rare encounters) | 手がかり | Never 物語の糸. "Its end" → 結末; "Step {0} of {1}" → 段階{0}/{1}; "overcome" (a rare foe) → 打ち倒す. |
| dungeon / master (of a level) | ダンジョン / 主 | "cleared" → 制圧. |
| ring of standing stones / Standing stones | 環状列石 | Never 環 / 石の環 alone. |
| the moon road(s) / moonsilver | 月の道 / 月銀 | "Step into the moonlight" → 月明かりの中へ; "Lunara's guardian" → Lunaraの守護者. |
| hell rift / the Rift / the hells | 地獄の裂け目 / 裂け目 / 地獄 | Never リフト. Rift tower → 裂け目の塔; Rift Warden → 裂け目の番人; Behemoth of the Rift → 裂け目のベヒーモス; "a hell's way in" → 地獄への入口; brimstone → 硫黄; "sealed of itself" → ひとりでに塞がる. |
| the cult / cultists / altar | 教団 / 邪教徒 / 祭壇 | |
| outlaws / bandits / brigands | 無法者 / 盗賊 / 山賊 | |
| raiders (an invasion's) / raiders (the goblin raiders' camps) | 襲撃者 / 略奪者 | Two different things in the game. |
| restless dead / demons | 彷徨える死者 / 悪魔 | Never 彷徨う死者. |
| the Order of the Bell / its brothers / the Prior / the Great Bell | 鐘の修道会 / 修道士 / 修道院長 / 大鐘 | Never 鐘の騎士団. |
| Orc King / drake / Dreadthorn / werewolf | オーク王 / ドレイク / ドレッドソーン / 人狼 | |
| the Sundered Ring / Halls of Bone / the Breach | 「裂かれた環」 / 「骨の広間」 / 「破口」 | |
| biomes | 農地、草原、森、荒れ野、湿地、暗い森、サバンナ、密林、不毛の地、燃える大地、ツンドラ、雪原、山岳、海辺 | farmland … shores. |
| horse / whistle / stable | 馬 / 笛 / 厩舎 | Coats: 鹿毛 / 芦毛 / 連銭芦毛 / 月毛 / 白毛 (bay, grey, dapple-grey, palomino, white). "Feed" → 餌. |
| Make camp / old campsite | 野営する / 古い野営の跡 | |
| uniform (a people's set) / disguise | 軍装 / 変装 | Never 軍服. "{n} worn" → {n}点着用. |
| statuses | 鈍足 / 蜘蛛の巣 / 根絡み / 凍え / 炎上 / 凍りつく / 転倒 / 衰弱 | slowed, Webbed, Rooted, Chilled, burning, frozen, thrown down, withering. |
| afflictions (verbs) | 毒を与える / 猛毒を与える / 病気にする / 衰弱させる / 炎上させる / 出血させる / 鈍足にする / 恐怖させる | |
| nearly always / often / sometimes / now and then | ほぼ必ず / よく / ときどき / まれに | |
| once a world | 1つのワールドに一度だけ | |
| blow / harm, damage | 攻撃 (一撃ごと = each blow) / ダメージ | Never 打撃; blows that can't reach → 近接攻撃. "charged" → チャージ. |
| Armour (the stat) / Dodge / Block | 防具 / 回避 / ブロック | |
| Melee / Ranged / spell power | 近接 / 遠隔 / 呪文の威力 | "Haggling" → 値切り; "Persuasion" → 説得. |
| Off hand / mace / quiver / spellward / mage's shield | オフハンド / メイス / 矢筒 / スペルワード / 魔術師の盾 | Wield / Wear → 手に持つ / 身に着ける (always 身に着ける for wearing). |
| gear slots | アミュレット / マント / 胴 / 腕当て / 手袋 / ベルト / 脚 / ブーツ / メインハンド / オフハンド | Cloak is マント everywhere (was クローク in the recipes). |
| gear by name | 大剣 / 戦斧 / 丸盾 / カイトシールド / タワーシールド / 革の帽子 / 鼻当て付きの兜 / 魔術師の帽子 / 兜 / 革の胴着 / ギャンベゾン / 鎖鎧 / 鎖帷子 / 板金鎧 / 腕甲 / 板金の手袋 / ガントレット / 戦士のベルト / ズボン / すね当て / 脚甲 / 板金のブーツ / サバトン / 戦闘ブーツ / 旅のマント | Greatsword, Battle axe, Round shield, Kite shield, Tower shield, Leather cap, Nasal helm, Wizard's hat, Helm, Leather jerkin, Gambeson, Mail shirt, Hauberk, Plate armour, Vambraces, Plated gloves, Gauntlets, War belt, Trousers / Breeches, Greaves, Leg guards, Plate boots, Sabatons, War boots, Travelling cloak. A recipe's name is the gear's own (was バトルアックス, ラウンドシールド, メイルシャツ, プレートアーマー … in the recipes). In prose too: ハルバード, ウォーメイス, モーニングスター, ヒーターシールド, 長弓, ナイフ. |
| gear's words before and after | attributive, joining directly: 頑丈な, 鋭い, 必中の, 熊の, 守りの | Joined suffix, prefix, gear ({2}{0}{1}). "X's harm" → Xの被ダメージ. A people's set: 王国の守り / 宮廷の守護者 / 支配領の影 / 盟約の鱗 / 大軍団の鉄皮. |
| elixir / draught / oil / phial | 霊薬 / 薬 / 油 / 小瓶 | Greater / Superior → 上級 / 最上級. Cure poison draught → 解毒薬; Burn salve → 火傷の軟膏; Bandage → 包帯. |
| metals | 青銅 / 鉄 / 鋼 / 銀 / 黒鋼 / 金 / ミスリル / 墓鉄 / アダマンタイト / オリハルコン | Ingot → …のインゴット. Mythril and Mithril are both ミスリル. |
| woods / cloths | 松 / 樺 / 樫 / トネリコ / イチイ / マホガニー / 心材 / 鉄木 / 幽霊木 / 森霊木; 亜麻布 / 羊毛 / 絹 / 蜘蛛糸 / 月絹 | Oak is 樫, never オーク (the orcs). "X wood" → X材; "Bolt of X" → Xの反物. |
| a material's powers | 頑健 / 活力 / 俊敏 / 鋭利 / 秘術 / 束縛 / 幸運 / 剛力 / 火 / 冷気 / 嵐 / 毒 / 酸 / 神聖 / 影 / 血 | Stoutness … Blood; Might (the power) → 剛力, Might (how mighty you are) → 戦力. "X on each blow" → 一撃ごとにX. |
| a spoil's parts | 毛皮 / 皮 / 牙 / 歯 / 爪 / 鉤爪 / 鱗 / 毒針 / 毒腺 / 毒袋 / 大顎 / 羽根 | pelt, hide or skin, fang or tusk, tooth, claw, talon, scale, sting, venom gland, venom sac, mandible, feather. |
| legendary effects | 氷縛 / 燼火爆 / 地裂 / 雷鞭 / 破滅の爆裂 / 石の心臓 / 薙ぎ払い / 魔女の火 / 鐘響 / 弔鐘 | Frostbind … Knell. Rings true / clear / dull / flat → 澄んだ / よく通る / 鈍い / 濁った響き. |
| unique things | Harrowstoneの心臓 / 王断ち / 緑炎の剣 / 最後の輪 / 晩鐘 / 堅塁 / 鐘の銀 | Heart of Harrowstone, Kingsplitter, Greenbrand, The Last Link, Vespers, The Bulwark, Bellsilver. |
| bonus (rolled) | ボーナス | "rolled as it's bought / made" → 購入時に決定 / 製作時に決定. |
| a unique (item) / Bound to you | ユニーク品 / あなた専用 | |
| junk | 不用品 | Never がらくた / ガラクタ. "Mark as junk" → 不用品に指定; "Not junk" → 不用品から外す; "Sell all junk" → 不用品をすべて売る. |
| Break down (salvage) | 分解 | |
| Craft / crafter / material, ingredient | 製作 / 職人 / 素材 | Main material / Second → 主素材 / 副素材; metal, wood, cloth, leather, gem, essence → 金属、木材、布、革、宝石、エッセンス. |
| crafters | 刀剣鍛冶 / 防具職人 / 弓職人 / 革職人 / 仕立て屋 / 宝飾職人 / 錬金術師 | Occult scriptorium → 秘術の写本室; Mystic Emporium → 神秘の商館; Master … → 名匠の…. |
| Buy / Sell (a shop's tabs) | 買う / 売る | |
| trade (between players) | 取引 | An "offer" → 提示; to offer → 出す; "Take back" → 取り下げる; "Agree" → 合意する; "Call it off" → 取引を中止. |
| Throw away / Drop / Split | 捨てる / 落とす / 分ける | |
| wound (a follower's) / down / mending at the guild | 負傷 / 戦闘不能 / ギルドで療養中 | "send for them" → 呼び戻す. |
| orders to followers | 標的を狙え / ついてこい / ここで待て (待て) / 護衛せよ / 下がれ / 攻撃待て (／自由攻撃) / 援護せよ | My target, Follow (me), Wait here (Wait), Guard me, Fall back, Hold fire (/ At will), Cover me. States: 追従中 / 待機中 / あなたを護衛中. "Help them" → 支援の対象にする. |
| trust (a follower's) / callings / byname / Renowned | 信頼 / 職業 / (「…」と呼ばれる) / 高名 | |
| armoury / reward (from it) | 武器庫 / 褒美 | 報酬 is pay for work. |

## The war and the war table

| English | 日本語 | Notes |
| --- | --- | --- |
| army | 軍勢 | As page.js. "our army" / "their army" in a sentence may be 自軍 / 敵軍; "Our …" → 味方の…; "{0} strong" → 兵力{0}名. |
| reserve | 予備隊 | Never 予備軍. Of a battle line too: left / centre / right / reserve → 左翼 / 中央 / 右翼 / 予備隊; "lines" → 戦列; "household" → 親衛隊. |
| reinforcements / skirmishers | 援軍 / 遊撃隊 | Never 増援. |
| camp (an army's, a band's) / palisade | 野営地 / 防柵 | Never 陣地. |
| supply wagon / supply depot / convoy / works | 補給馬車 / 補給所 / 輸送隊 / 生産拠点 | "goods" → 荷. |
| stores (a people's) | 備蓄 | Never 蓄え. |
| guard tower / Watchtower / forward garrison | 監視塔 / 見張り塔 / 前線駐屯地 | The guard tower is a people's fortification; the Watchtower is a place outlaws hold. |
| garrison (soldiers) / Garrison (a place) | 守備隊 / 駐屯地 | captain of the guard → 衛兵隊長; guardsmen → 衛兵. |
| standard / standard-bearer / commander | 軍旗 / 旗手 / 指揮官 | |
| the council / its plans / Knights | 評議会 / 評議会の計画 / 騎士 | |
| war mission | 戦の任務 | Never 戦争任務. |
| muster | 召集 | Never 招集. "A muster gathers {0}" → {0}召集がかかっている: the phrases that fill it end so they join (…のため / …で). |
| rise / rising (a subject people) | 蜂起 | "serve" → 従う; "rule the continent" → 大陸を統べる. |
| Brought under / Fallen / Risen! / Rule broken | 従属 / 陥落 / 蜂起！ / 支配の終わり | Fate headings. |
| Not yet explored | 未探索 | |

## Multiplayer

| English | 日本語 | Notes |
| --- | --- | --- |
| world | ワールド | |
| world server / server | ワールドサーバー / サーバー | |
| host (verb and person) | ホスト (ホストする) | |
| owner (a world's) | オーナー | "You own it" → あなたがオーナーです. |
| a friend | フレンド | |
| others / other players | ほかのプレイヤー | In labels: 他のプレイヤー. |
| Public Worlds | 公開ワールド | 公開 only for worlds open to strangers. |
| open (a world) to others | 開放する | "Open my world to others" → 自分のワールドを開放する; "Close the world to others" → ワールドの開放を終了. Never 公開 here. |
| Open to anyone | 誰でも参加可 | |
| listed / List it on the server | 掲載 / サーバーに掲載する | "Unlisted" → 非掲載. |
| Join a World on another Device | 別のデバイスのワールドに参加 | Contents: "Join a device's" → デバイスのワールドに参加. |
| Join a World Hosted on a Server | サーバー上のワールドに参加 | Contents: "Join a server's" → サーバーのワールドに参加. |
| Known Servers | 登録済みサーバー | "a server you know" → 登録済みのサーバー. |
| Host on this Device | このデバイスでホスト | Contents: "Host here" → ここでホスト. |
| Host on a Server | サーバーでホスト | |
| a world on a device / on a server | デバイス上のワールド / サーバー上のワールド | |
| default server / official server | 標準サーバー / 公式サーバー | "Add the default server back" → 標準サーバーを追加し直す. |
| Join | 参加 | |
| Code / four-letter code | コード / 4文字のコード | |
| Look for it on | 探すサーバー | |
| Change who comes | 参加キャラクターを変更 | |
| Who hosts / Through which server | ホストするキャラクター / 経由するサーバー | |
| Invite others | 他のプレイヤーを招待 | |
| Who's here / Here now | 参加中のプレイヤー / 現在の参加者 | |
| invite link | 招待リンク | "Replace the link" → リンクを作り直す; "Copy the link" → リンクをコピー. |
| short code | ショートコード | "Make a short code" → ショートコードを作成; "Enter a short code" → ショートコードを入力; its "Enter" button → 決定. |
| square code | 二次元コード | The generic word; not QRコード. |
| key (to a world) | キー | owner's key → オーナーキー; creator key → 作成キー; admin key → 管理キー. "Revoke" / "Revoked" → 取り消す / 取り消し済み. |
| You hold a key to it | キーを持っています | |
| Needs a key | キーが必要 | |
| trusted (player) | 信頼プレイヤー | |
| ticket | チケット | |
| My servers and tickets | マイサーバーとチケット | "Take it in" → 取り込む. |
| player code / player id / player name | プレイヤーコード / プレイヤーID / プレイヤー名 | "Show my code" → コードを表示; "Use my code from another device" → 別のデバイスのコードを使う. |
| Up / Can't be reached / Another version | 稼働中 / 接続できません / バージョン違い | A server's state. A server world's: Going now / Waiting for someone to come in → 進行中 / 誰かが入るのを待機中. |
| Offline for upkeep | メンテナンスのためオフライン | |
| Check again / Forget / Add | 再確認 / 登録解除 / 追加 | |
| Nearby | 近くのサーバー | |
| Test from outside | 外部から接続テスト | |
| Open the game from this server | このサーバーからゲームを開く | |
| connects players | プレイヤー同士を接続 | |
| anyone may make worlds | 誰でもワールドを作成可能 | The server's switch "Let any player make worlds" → 誰でもワールドを作成可能にする. |
| linked directly / on your network / through the server | 直接接続 / 同じネットワーク / サーバー経由 | |
| Visit as your own / Copies stay here / Made here | 自分のキャラクターで訪問 / コピーが残る / ここで作成 | "Take one home" → 連れ帰る. |
| hero (a player's, in a world) | キャラクター | Not 英雄: the page uses hero and character for the same thing. |
| Make the world / Delete this world | ワールドを作成 / このワールドを削除 | "Leave the world" → ワールドから出る. |
| Moderation | モデレーション | |
| report / block | 通報 / ブロック | "Blocked players" → ブロックしたプレイヤー. |
| mute / send out / ban | ミュート / 退出させる / 追放 | Headings: ミュート中 / 追放中. "Lift" → 解除; "for good" → 無期限; "Till {0}" → 期限：{0}. |
| moderator / the server's keeper, admin | モデレーター / (サーバーの) 管理者 | Whoever runs a world → 運営者. |
| report reasons | 暴言・嫌がらせ / スパム / 不正行為 / 年齢制限に満たない可能性 / その他 | Abuse, Spam, Cheating, May be under age, Something else. |
| Unblock | ブロック解除 | |
| Classic | クラシック | The lockstep netcode's switch. |
| at peace / at war | 和平 / 戦争 (の状態) | |
| World (the menu's page) | ワールド | Named in a sentence: 「ワールド」 (「ポーズ中」→「ワールド」). |
| {0} of {1} playing / in | {0}/{1}人がプレイ中 / 参加中 | |
| bring a world to the server | サーバーに移す | |
| management page | 管理ページ | Its sections: 「設定」→「作成キー」/「更新」, 「インターネット」. |
| relay / this game's own relay | リレー / このゲーム自身のリレー | |
| broker | 仲介サーバー | Never 接続窓口. |
| link (between games): strong, fair, weak | 接続：良好 / 普通 / 不安定 | "a word there and back" → 往復. |
| newcomer (to a server) | 新規プレイヤー | |
| what servers keep of you | サーバーが保存しているあなたの情報 | |
| Experimental / Public (badges) | 実験的 / 公開 | "Most players" → 最大人数. |
| squad (several parties together) | 連合隊 | Never 分隊 / 連合. "Form a squad" → 連合隊を結成; "Allied" → 加盟中; "the squad's chat" → 連合隊チャット. |
| yield (a duel) | 降参 | |
| Measured {name} | 計測「{name}」 | |

## Game options

| English | 日本語 | Notes |
| --- | --- | --- |
| Graphics / Visual quality | グラフィック / 画質 | |
| Adaptive / Automatic | 自動調整 / 自動 | |
| Text size | 文字サイズ | |
| Screen shake | 画面の揺れ | |
| Sword pointer / Large pointer | 剣のポインター / 大きなポインター | |
| Sound / Sound effects / Environment / Music | サウンド / 効果音 / 環境音 / 音楽 | |
| Controls | 操作 | |
| Bindings | 割り当て | Keys and buttons both. |
| Handheld presets | 携帯機プリセット | "handheld gaming PC" → 携帯型ゲーミングPC; "back buttons" → 背面ボタン. |
| Controller | コントローラー | |
| Rumble | 振動 | |
| dead zone | デッドゾーン | |
| Camera / Battle cam | カメラ / バトルカメラ | turning → 回転; tilting → 傾き; "Camera follows" → カメラの追従. |
| Gameplay | ゲームプレイ | |
| Chat and players | チャットとプレイヤー | |
| direct message / DM | ダイレクトメッセージ / DM | |
| Nanny Mode | みまもりモード | The usual Japanese word for parental watching-over. "Quick phrases" → 定型文. |
| on / off | オン / オフ | "on to start with" → 初期設定はオン. |
| lock code (Nanny Mode) | ロックコード | "Unlock" → ロック解除. |
| Spare (binding column) | 予備 | |
| text size: As it comes / Large / Larger, for a TV | 標準 / 大 / 特大（テレビ向け） | |
| Keeping up (Adaptive's note) | 自動調整中 | |
| Freeze / Slow / Picture lost / Press lost | フリーズ / 低速 / 描画の消失 / 入力の取りこぼし | Debug log kinds. |
| (suggested) | （推奨） | |
| Low / Medium / High (visual quality) | 低 / 中 / 高 | |

## Gods, the Order of the Bell and the cult

| English | 日本語 | Notes |
| --- | --- | --- |
| the Hearth / the Silence | 「炉」 / 「沈黙」 | "child of the Hearth" → 「炉」の子; the seventh spark → 七番目の火花. |
| the Six | 六柱 | The name. 六柱の神々 where a text first tells who they are or swears by them; never 六神. "the other five" → ほかの五柱. |
| the Hollow One | 「虚ろなる者」 | Was 虚ろなるもの. |
| the Hollow Choir / the Choir | 「虚ろなる聖歌隊」 / 聖歌隊 | Was 虚ろの聖歌隊. The hells' cult that sings the gates open. Its Hierophant / high priest → 大祭司 (a dungeon's "Cult Hierophant" → 教団の祭司長); cantor 詠唱者, Precentor 先唱者, Lector 読師, Chorister 歌い手. |
| the Black Choir | 「黒の聖歌隊」 | Was 黒き聖歌隊. The Order's brothers who sleep under the Great Bell. |
| gods' titles | 暁の母 / 赤き角笛 / ヴェールの星 / 最後の門の守り手 (守り手) / 宵の薔薇 / 鉄床の手 / 雷の王 / 深みを呼ぶ者 / 収穫の母 / 銀の貴婦人 / 旅ゆく者 / 陽気なる君 | Dawnmother, Red Horn (was 赤き角), Veiled Star, Keeper of the Last Gate (was 番人), Rose of Evening, Anvilhand (was 金床の手), Thunderlord, Deep-Caller, Harvest Mother, Silver Lady, Wayfarer, Merry Lord. Bare noun phrases; in 「」 in running text. A knight of the Red Horn → 「赤き角笛」の騎士. |
| acolyte / alms box / blessing / tithe | 侍祭 / 喜捨箱 / 祝福 / 十分の一税 | Was 貢納 for tithes. |
| priest | 司祭 (the temples', the Order's) / 神官 (a tomb's, a hell's) | hedge priest → 野良司祭 (was 野の司祭, 流れの司祭). An invader's "high priest" → 大司祭. |
| the Voice of the Bell | 「鐘の声」 | The Prior's title too. |
| the unrung | 鐘に応えぬ者 | Was 鐘なき者. The writ's line is the same wherever it's read: 鐘に応えぬ者が、鐘の音の届く地に立つことは許されぬ。 |
| the Rule (of the Order) | 戒律 | Was 会則. |
| cleanse / a cleansing / the cleansers | 浄める / 「浄め」 / 浄め手 | Was 浄化, 浄化者. Brother Anselm the Cleanser → 浄め手のAnselm修道士. |
| initiate (the Order's) | 修練士 | Was 見習い, 入門者. Master of Initiates → 修練長. 見習い is a smith's apprentice. |
| the Order's men | 鐘の修練士 / 鐘の修道士 / 鐘のメイス修道士 / 鐘の槍修道士 / 鐘の弓兵 / 鐘の騎兵 / 鐘の修道院長 | Castellan 城代, Sub-Prior 副院長, Almoner 施物係, Master-at-arms 武術師範. |
| Bellhaven's parts | 中庭 / 居城 / 鐘楼 / 回廊 / 書庫 / 大広間 / 鐘の間 / 参事会堂 | courts (was 庭), keep (was 主塔), belfry, cloister, library, great hall, bell chamber, chapter-house. Mother house → 本院; a bell's clapper → 舌. |
| thin place | 薄い場所 | Was 薄き場所. 世界の薄い場所 where it's first told. |
| the Sample / its kin | サンプル / サンプルの眷属 | Debug mode's thread. |

## The hells, and what lives there

| English | 日本語 | Notes |
| --- | --- | --- |
| a hell's levels | 「破口」 / 「骨の広間」 / 「炎の川」 / 「奈落」 | the Breach, the Halls of Bone, the River of Fire (was 火の川), the Pit. Bare as a label or in a title. |
| the Lord of the Pit | 「奈落」の主 | Was 「奈落」の王, 奈落の君主. Vharzul is the elder brother (兄Vharzul / 弟). |
| the Hellforge / Hell tear / Rift altar | 地獄の炉 / 地獄の綻び / 裂け目の祭壇 | |
| gorger | 貪り鬼 | Was 喰らい in the names. 鉱滓の貪り鬼 / 膨れ貪り鬼 / 貪り鬼の戦将 (Slag, Bloat, Gorger warlord). Chained glutton → 鎖の大喰らい. |
| walker (a hell's) | 地獄歩き | Was 歩み手 in the names. 硫黄歩き / 灰歩き / 地獄歩き / 胆汁歩き (Brimstone, Ash, Hellwalker, Bile). |
| fiend / demon | フィーンド / 悪魔 | Was 魔鬼 for fiend. Greater demon 上位悪魔, Demon lord 悪魔の王, Demon Boss 悪魔の首領. |
| flayling / the flayed | 皮剥がれ / 皮を剥がれたもの | |
| riftling / rift stalker | 裂け目の仔 / 裂け目の追跡者 | |
| the hound (a hell's, of the old tale) | 番犬 | Ashmaw, the Hound Unchained → 解き放たれし番犬Ashmaw (was 猟犬). 猟犬 is a hunting hound (アンヌンの猟犬). Cerberus → ケルベロス. |
| Vharzul the Greenflame / Ashkhar the Bellbound | 緑炎のVharzul / 鐘に縛られしAshkhar | The Bellbound → 鐘に縛られしもの. |

## Creatures

| English | 日本語 | Notes |
| --- | --- | --- |
| names | The creature's label is its name wherever it's said: in lore, spoils, materials and talk. | Small beasts are katakana (ネズミ, コウモリ, ムカデ, サソリ, ヒル, カエル, ワニ, ハゲワシ, イナゴ, クサリヘビ), the big ones kanji (狼, 猪, 熊, 蜘蛛, 蟻, 牡鹿). |
| Giant rat / Bat swarm / Giant centipede / Great centipede | 大ネズミ / コウモリの群れ / 大ムカデ / 巨大ムカデ | Was 大鼠, 蝙蝠, 百足. |
| Brown bear / Dire wolf / Werewolf / the Moonfang | ヒグマ / ダイアウルフ / 人狼 / ムーンファング | Was 月牙. Katakana like ドレッドソーン. |
| Cape buffalo / Wild bull | アフリカ水牛 (水牛) / 野牛 | Was アフリカスイギュウ, バッファロー. |
| Bloodfly | 吸血バエ | Was 血蠅, 血吸い蠅, 吸血蝿. |
| Will-o'-wisp / Wisp | ウィル・オ・ウィスプ / ウィスプ | Was 鬼火. |
| Chimera / Hellhound / Draugr | キマイラ / ヘルハウンド / ドラウグル | Was キメラ, 地獄の猟犬, ドラウグ. |
| Shadow stalker / Moon moth / Gloomweaver / Gilded scarab | 影の追跡者 / 月光蛾 / 闇織り蜘蛛 / 黄金のスカラベ | Was シャドウストーカー, 月蛾, 闇紡ぎ. |
| Rock tusker | 岩牙獣 | Was 岩牙猪. |
| treants | トレント: 蝕まれた / 鉄樹皮の / 幽霊木の; 森の古老 (古老) | Blighted (was 枯れ病の), Ironbark, Ghostwood (was 幽霊樹), Sylvan ancient. blight → 蝕み (was 穢れ, 胴枯れ). |
| folklore's | ナッカー / ホドメドッド / ボガート / ブラックシャック (シャック) / ケルピー / 夢魔 / アウィツォトル / ピクシー / マンドレイク / バジリスク | Knucker, Hodmedod, Boggart, Black shuck, Kelpie, Mare, Ahuizotl, Pixie, Mandrake, Basilisk. |
| the dead | スケルトン / レイス / ワイトの王 / 彷徨える亡霊 / 墓所の主 | Skeleton (an armoured skeleton described is 骸骨), Wraith, Wight lord, Restless ghost, Tomb Lord. barrow → 塚. |
| goblins, trolls, orcs | ゴブリンの略奪者 / ゴブリンの爆弾兵 / ゴブリン王 / トロール / フロストトロール / オーガ / オークの戦将 / オークの掠奪兵 / オークの闘士 / オークの襲撃兵 | Never トロル. champion → 闘士 (was 勇士). |
| golems | ストーンゴーレム / ミスリルゴーレム / アダマンタイトゴーレム / オリハルコンの巨像 | |
| Ant Monster / brood / Tunnel crawler / Widow matriarch | 蟻の怪物 / 眷属 / 坑道這い / 後家蜘蛛の女家長 | |
| Elite {0} | エリートの{0} | |
| bestiary levels | 目撃 / 既知 / 研究済み / 熟知 | Sighted, Known, Studied, Mastered. |
| affliction labels | 毒 / 猛毒 / 病気 / 衰弱 / 炎上 / 出血 / 鈍足 / 恐怖 | Nouns. |
| what a blow does | よろめかせる / ひるませる / 転倒させる / 吹き飛ばす / 出血させる | stagger, check, knock down, throw, lay a wound open. "No blast moves it" → どんな爆風にも動じない; "sees in the dark" → 暗闇でも目が利く. |
| dens | 熊の巣 / 猪のぬた場 / ピューマのねぐら / ワイバーンの巣 / ナッカーの穴 | |

## Orcs, realms and folk

| English | 日本語 | Notes |
| --- | --- | --- |
| the Horde / Warchief / clan / war band / war camp | 大軍団 / 大族長 / 氏族 / 戦団 / 戦陣 | Was Horde in Latin letters, 戦の野営地. Vorgash the Ironcrowned → 「鉄冠の」Vorgash; the Iron Crown → 鉄の冠 (was 鉄の王冠). The marches → 辺境; the moor → 荒れ野. |
| realms ("the R of X" → X + R) | 王国 / 宮廷 / 支配領 / 氏族連合 / 盟約 / 大軍団 | Kingdom, Court, Dominion, Prides, Covenant, Horde. |
| rulers | 王 / 女王 / 大公 / 女大公 / アルコン / ハーン / ハトゥン / 大語り部 / 大族長 | |
| ranks among one's people | 平民 / 自由民 / 家臣 / 騎士 / 領主 / 評議員 | Commoner … Councillor. Lord is 領主 as a rank and as a title after a name (was 卿). Lady of X → Xの女領主; Governor of X → Xの総督. |
| steward / reeve / crier / herald | 家令 / 代官 / 触れ役 / 布告官 | |
| the war's ages | 不穏な平和 / 国境紛争 / 戦争 / 征服 | Fit {age}の時代. |
| soldiers | 巡回兵 / 番兵 / 衛兵 / 歩哨 / 斥候 / 前衛 / 遊撃兵 / 将軍 / 隊長 | patrol, guard, guardsman, sentry, scout, vanguard, skirmisher, general, captain. Household guard → 親衛兵. |
| invaders | 盗賊 / 北方人 / 灰の教団 / 傭兵団 (傭兵) / 海賊 | Bandits, Northmen, the Ashen Cult, Sellswords, Corsairs. Jarl ヤール, huscarl ハスカール. |
| works by kind / what they yield | 製材所 / 鉱山 / 採石場; 木材 / 鉄 / 石材 | {0}の鉱山. |
| places of the peoples | 樹の館 / 星見の塔 / 月の泉 / 蜘蛛の祠 / 黒曜石の尖塔 / 影の門 / 太陽の神殿 / 群れの岩 / 水場 / ジッグラト / 孵化場 / 蛇の池 / 戦のトーテム / 髑髏の穴 / 闘いの穴 | |
| a dungeon's level / this floor | 第2層 … / この階 | Its arena → 闘技場. |
| taverns | …亭 | The X and Y → XとY亭; The X's Head → Xの頭亭; Wenches and Ale → 酒場娘とエール亭. |
| townsfolk | 酒場の亭主 / 給仕娘 / 酔客 / 女将 / 宿の主人 / 見習い / 司祭 / 侍祭 / 薬草師 / 書記 (Clerk) / 写字生 (Scribe) / 需品係 / 秘術師 / 店主 / 遊女 | "stranger" (a name not known) → 旅の方; said in scorn → よそ者. |
| moon phases | 新月 / 三日月 / 上弦の月 / 十三夜月 / 満月 / 居待月 / 下弦の月 / 有明月 | |
| months | 雪解けの月 / 種蒔きの月 / 盛夏の月 | Thawmonth, Seedmonth, Highsun. |
| the Lantern Company / the Magpies | ランタン団 / カササギ団 | |
| emotes | 手を振る / お辞儀 / うなずく / 首を振る / 歓声 / ガッツポーズ / 首をかしげる / 手招き | "Bow" alone is the weapon, 弓; the emote is its own key. |
