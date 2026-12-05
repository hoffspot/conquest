# 用語集: English → 日本語 (ja)

One glossary for the whole interface: the page's own words (`page.js`) and the interface code
(`main.js`, `game1.js`, `game2.js`, `panels.js`, `screens.js`). Every file uses these words.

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
gods' and other proper names of the world (Bellhaven, Sar Mordal, Harrowstone, Lunara) stay in
Latin letters until the core's names are translated; a place's title is translated round the
name (Sar Mordalの塔). A people's adjective in a slot is the bare name (エルフ, オーク), no の: every
sentence here writes {0}の…. Title and name are written name first ({1}{0}).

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
| Wizard's Walk | 魔術師の歩み | A spell's name: confirm when the spells are translated. |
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
| rank (the guild's) / merit / card | ランク / 功績 / ギルドカード | Never 階級. Copper → カッパー, Mithril → ミスリル; "Not registered" → 未登録; "branch" → 支部; the guild's desk or counter → 受付; receptionist → 受付係. |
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
| Vigor / Stun | 活力 / スタン | Spells' names: confirm when the spells are translated. |
| Summon / Zombify / Light | 召喚 / ゾンビ化 / 灯り | As above. A player's "summons" → 召喚; "Resist" → 拒む. |
| Cure (the spell) / cure / Heals / Buffs | 治療 / 治療する / 回復 / 強化 | "Buff all" → 全強化; "Buffing" → 強化中; the floating word "Cured" → 治癒. Confirm when the spells are translated. |
| Hexes / tier (a school's) / Cooldown / cast in | 呪詛 / ティア / クールダウン / 詠唱 | "Level {0} of 5" → レベル{0}/5; "Not yet learnt" → 未習得; a school "Mastered" → 極めました. |
| Prismatic sigil / chain / piece / Prismatic Destruction | プリズムの印章 / 連鎖 / かけら / 「プリズムの破壊」 | Spell name: confirm with the spells' batch. |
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
| Off hand / mace / quiver / spellward / mage's shield | オフハンド / メイス / 矢筒 / スペルワード / 魔術師の盾 | Confirm against the gear names' batch. Wield / Wear → 手に持つ / 身に着ける (always 身に着ける for wearing). |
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
