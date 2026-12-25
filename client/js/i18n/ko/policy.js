// 한국어: the privacy and rules pages' own words (client/privacy.html, client/rules.html) and
// their module's (client/js/app/policy-page.js), as scripts/words.js keys them. The only file those
// pages read (scripts/build-manifest.js policyLine): everything they say is here, the rules a
// player agrees to before a public world among them (client/js/main.js PUBLIC_RULES).
Object.assign(globalThis.PELLAGOS_WORDS, {
    "What a server keeps about you": "서버가 보관하는 내 정보",
    "Pellagos has no accounts, no email addresses and no passwords. Playing on your own keeps everything on your device. This page is about playing in a world on a server.": "Pellagos에는 계정도, 이메일 주소도, 비밀번호도 없습니다. 혼자 플레이하면 모든 것이 기기에만 보관됩니다. 이 페이지는 서버의 월드에서 플레이하는 경우에 관한 것입니다.",
    "Who's responsible": "책임자",
    "Each server is run by its own owner, who is responsible for what it keeps. <0>Their address is on the server's own page.</0>": "각 서버는 그 소유자가 운영하며, 서버가 보관하는 정보에 대한 책임은 소유자에게 있습니다. <0>소유자의 주소는 서버의 자체 페이지에 있습니다.</0>",
    "Who you are to a server": "서버가 플레이어를 알아보는 방법",
    "Your device makes a <0>player code</0>. From it comes a player id, which is all a server knows you by, with the name you choose to go by. Nobody can turn the id back into the code. The code stays on your device unless you copy it to another.": "기기가 <0>플레이어 코드</0>를 만듭니다. 그 코드에서 플레이어 ID가 나오며, 서버는 이 ID와 플레이어가 고른 이름으로만 플레이어를 알아봅니다. 누구도 ID를 코드로 되돌릴 수 없습니다. 코드는 다른 기기로 복사하지 않는 한 기기에만 남습니다.",
    "What's kept, and for how long": "무엇을 얼마나 오래 보관하는지",
    "What": "항목",
    "Why": "이유",
    "Kept": "보관 기간",
    "Your player id, the name you go by, when you first and last played, and how long you've played": "플레이어 ID, 불리는 이름, 처음과 마지막으로 플레이한 때, 플레이한 시간",
    "So you're the same player each time, and so bans hold": "매번 같은 플레이어로 알아보고, 입장 금지가 유지되도록",
    "Until you delete it": "플레이어가 삭제할 때까지",
    "An age range (never your birth date), if you've been into a public world": "공개 월드에 들어간 적이 있는 경우 나이대(생년월일은 절대 보관하지 않음)",
    "Public worlds aren't open to under-13s": "공개 월드는 만 13세 미만에게 열려 있지 않으므로",
    "Your heroes in each world": "각 월드에 있는 플레이어의 캐릭터",
    "They're the game": "게임 그 자체이므로",
    "As long as the world is": "월드가 있는 동안",
    "The network address you last came from": "마지막으로 접속한 네트워크 주소",
    "To limit abuse and hold bans": "악용을 제한하고 입장 금지를 유지하기 위해",
    "<0>30</0> days after you were last in that world": "그 월드에 마지막으로 있었던 날부터 <0>30</0>일",
    "What's said in public worlds": "공개 월드에서 오간 말",
    "So reports can be looked into": "신고를 살펴볼 수 있도록",
    "<0>30</0> days": "<0>30</0>일",
    "Reports of players, and what a moderator did about them": "플레이어에 대한 신고와 그에 대해 운영자가 한 조치",
});
