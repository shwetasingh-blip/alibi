import "server-only";
import type { CaseFile, Fact, Topic } from "./types";

/**
 * Pre-written cases, two per level. Used when no API key is set, when the AI call fails,
 * or when a generated case fails validation, so the game is always playable.
 * They live only on the server: the browser only ever sees sealed copies.
 */

const f = (topic: Topic, claim: string, truth: string | null = null): Fact => ({ topic, claim, truth });

export type FallbackCase = { key: string; level: number; file: CaseFile };

export const FALLBACK_CASES: FallbackCase[] = [
  {
    key: "trophy",
    level: 1,
    file: {
      title: "The Missing Trophy",
      setting: "Campus common room, quiz finals night",
      item: "the inter-college quiz trophy",
      crime: "The gold quiz trophy vanished from its display case in the common room between 8:30 and 9:00 PM.",
      timeOfCrime: "8:45 PM",
      suspects: [
        {
          id: "kabir", name: "Kabir Mehta", role: "Quiz team captain", avatar: "🧑‍🎓",
          personality: "Confident, talks fast, gets defensive when pushed.",
          opening: "I was revising in the library the whole evening. Ask anyone.",
          isCulprit: true, secret: null,
          facts: [
            f("alibi", "I was in the library from 8:30 till about 9:15, revising for tomorrow.", "I left the library at 8:35, went to the common room, took the trophy and hid it in my locker."),
            f("witness", "I didn't see anyone. The library was empty.", "I saw Ananya at the vending machine outside the common room at 8:40."),
            f("motive", "That trophy is our team's pride. Why would I touch it?", "I cracked its base at practice last week and wanted it fixed before anyone noticed."),
            f("item", "Last time I saw it was this afternoon, in the display case."),
          ],
        },
        {
          id: "ananya", name: "Ananya Rao", role: "Canteen volunteer", avatar: "🧑‍🍳",
          personality: "Chatty, observant, a bit tired from her shift.",
          opening: "I was restocking the vending machine right outside the common room.",
          isCulprit: false, secret: null,
          facts: [
            f("alibi", "I was restocking the vending machine outside the common room from 8:30 to 8:50."),
            f("witness", "Around 8:40 I saw Kabir walk into the common room with his bag. He looked in a hurry."),
            f("motive", "Honestly, I don't care about quiz trophies. I just want my shift to end."),
            f("item", "It was in the case at 8:30 when I arrived. Shiny as ever."),
          ],
        },
        {
          id: "dev", name: "Dev Malhotra", role: "Security guard", avatar: "💂",
          personality: "Formal, proud of his job, worried about being blamed.",
          opening: "Nobody got past my gate tonight. Whoever did this was already inside.",
          isCulprit: false, secret: null,
          facts: [
            f("alibi", "I was at the main gate checking IDs from 8 to 9."),
            f("witness", "Nobody came through the gate after 8:20. The thief was already inside the building."),
            f("motive", "If something goes missing on my watch, I get blamed. I want this solved."),
            f("item", "On my 8 o'clock round it was in the case, and the lock was fine."),
          ],
        },
      ],
      timeline: [
        { time: "8:00 PM", event: "Dev does his round; the trophy is in the case.", knownBy: ["dev"] },
        { time: "8:30 PM", event: "Ananya starts restocking the vending machine; the trophy is still in the case.", knownBy: ["ananya"] },
        { time: "8:35 PM", event: "Kabir signs out of the library.", knownBy: ["kabir"] },
        { time: "8:40 PM", event: "Kabir walks into the common room with his bag, past Ananya.", knownBy: ["kabir", "ananya"] },
        { time: "8:45 PM", event: "Kabir takes the trophy and hides it in locker 14.", knownBy: ["kabir"] },
        { time: "9:00 PM", event: "The trophy is reported missing.", knownBy: ["all"] },
      ],
      clues: [
        { id: "c1", title: "Library sign-out sheet", detail: "Kabir Mehta signed out of the library at 8:35 PM.", pointsTo: "kabir", redHerring: false, explanation: "Kabir says he was in the library until 9:15, but the sheet shows he left at 8:35." },
        { id: "c2", title: "Gold smudges on locker 14", detail: "Fresh gold trophy-polish smudges on locker 14, which is assigned to Kabir.", pointsTo: "kabir", redHerring: false, explanation: "The trophy was hidden in Kabir's locker." },
        { id: "c3", title: "Vending machine receipt", detail: "A receipt from the machine outside the common room, time-stamped 8:42 PM.", pointsTo: "ananya", redHerring: true, explanation: "Ananya was restocking there, which she freely admits. It proves nothing." },
      ],
      solution: { culpritId: "kabir", proofClueIds: ["c1", "c2"], explanation: "Kabir left the library at 8:35, Ananya saw him enter the common room at 8:40, and the trophy ended up in his locker. He hid it because he had cracked it at practice." },
    },
  },
  {
    key: "demoday",
    level: 1,
    file: {
      title: "The Sabotaged Demo Day",
      setting: "Startup demo day, college auditorium",
      item: "Team Nova's pitch deck",
      crime: "Team Nova's pitch deck was deleted from their laptop in the green room at 10:10 AM, twenty minutes before they were due on stage.",
      timeOfCrime: "10:10 AM",
      suspects: [
        {
          id: "rohan", name: "Rohan Das", role: "Team Nova's designer", avatar: "🧑‍🎨",
          personality: "Quiet, sarcastic, keeps checking his phone.",
          opening: "I was out getting chai for the team. I designed half that deck, why would I delete it?",
          isCulprit: true, secret: null,
          facts: [
            f("alibi", "At 10:10 I was at the coffee stall getting chai for the team.", "At 10:10 I was at the team laptop in the green room, deleting the deck."),
            f("witness", "I didn't see anyone near the green room.", "As I left the green room at 10:12 I passed Arjun in the corridor."),
            f("motive", "I love this team. I designed half those slides.", "My name was left off the credits slide and I was furious."),
            f("item", "Last time I saw the deck was at 9:30, and it was fine."),
          ],
        },
        {
          id: "arjun", name: "Arjun Nair", role: "Event volunteer", avatar: "🙋",
          personality: "Eager, helpful, slightly nervous around organisers.",
          opening: "I was setting up chairs in the corridor right outside the green room.",
          isCulprit: false, secret: null,
          facts: [
            f("alibi", "I was setting up chairs in the corridor outside the green room from 10:00 to 10:20."),
            f("witness", "At about 10:12 I saw Rohan come out of the green room, stuffing his phone in his pocket."),
            f("motive", "No team is mine. I'm just helping run the day."),
            f("item", "Team Nova rehearsed with the deck at 9:45. It was working then."),
          ],
        },
        {
          id: "meera", name: "Meera Iyer", role: "Rival team lead", avatar: "👩‍💼",
          personality: "Competitive, blunt, very sure of herself.",
          opening: "I was on stage doing a mic check. I want to win, but fairly.",
          isCulprit: false, secret: null,
          facts: [
            f("alibi", "I was on the main stage doing a mic check from 10:00 to 10:20."),
            f("witness", "From the stage I could see the coffee stall. It was closed at 10:10, nobody there."),
            f("motive", "Sure, I want to win. By being better, not by cheating."),
            f("item", "I never saw their deck. Why would I?"),
          ],
        },
      ],
      timeline: [
        { time: "9:45 AM", event: "Team Nova rehearses with the deck; it works.", knownBy: ["rohan", "arjun"] },
        { time: "10:00 AM", event: "The coffee stall puts up a 'Back at 10:30' sign.", knownBy: ["meera"] },
        { time: "10:10 AM", event: "Rohan deletes the deck on the green room laptop.", knownBy: ["rohan"] },
        { time: "10:12 AM", event: "Rohan leaves the green room and passes Arjun.", knownBy: ["rohan", "arjun"] },
        { time: "10:25 AM", event: "Team Nova finds the deck missing.", knownBy: ["all"] },
      ],
      clues: [
        { id: "c1", title: "Coffee stall sign", detail: "The coffee stall had a 'Back at 10:30' sign up from 10:00 to 10:30.", pointsTo: "rohan", redHerring: false, explanation: "Rohan says he was buying chai at 10:10, but the stall was closed." },
        { id: "c2", title: "Stylus by the laptop", detail: "A design stylus engraved 'R.D.' was found next to the green room laptop at 10:15.", pointsTo: "rohan", redHerring: false, explanation: "Rohan's stylus puts him at the laptop." },
        { id: "c3", title: "Rival's notebook", detail: "Meera's notebook has 'BEAT TEAM NOVA' written across a page.", pointsTo: "meera", redHerring: true, explanation: "Meera is competitive, but she was on stage the whole time." },
      ],
      solution: { culpritId: "rohan", proofClueIds: ["c1", "c2"], explanation: "The coffee stall was closed, Arjun saw Rohan leave the green room at 10:12, and his stylus was by the laptop. He was angry about being left off the credits." },
    },
  },
  {
    key: "laptop",
    level: 2,
    file: {
      title: "The Missing Pitch Laptop",
      setting: "Co-working space, Thursday evening",
      item: "the pitch laptop on desk 4",
      crime: "A startup's pitch laptop disappeared from desk 4 while its founder was at dinner, around 7:30 PM.",
      timeOfCrime: "7:30 PM",
      suspects: [
        {
          id: "vikram", name: "Vikram Joshi", role: "Office manager", avatar: "🧔",
          personality: "Smooth, polite, answers questions with questions.",
          opening: "I was stuck in a video call in meeting room B all evening.",
          isCulprit: true, secret: null,
          facts: [
            f("alibi", "At 7:30 I was in a video call in meeting room B, door closed.", "At 7:30 I unplugged the laptop from desk 4 and put it in my backpack."),
            f("witness", "I didn't see a soul. I was stuck in that call.", "I took a pizza from Neel at reception at 7:25, then walked to desk 4."),
            f("motive", "That startup pays a big part of our rent. Why would I hurt them?", "A rival startup offered me a job if I brought them the pitch."),
            f("item", "It was on desk 4 when I walked past at 7:00."),
          ],
        },
        {
          id: "sana", name: "Sana Kapoor", role: "Intern", avatar: "👩‍💻",
          personality: "Earnest, a little anxious, wants to help.",
          opening: "I was at the hot desks by the window the whole time.",
          isCulprit: false, secret: null,
          facts: [
            f("alibi", "I was working at the hot desks by the window from 7 to 8."),
            f("witness", "Around 7:30 I saw Vikram walk toward desk 4 with his backpack. Meeting room B was dark."),
            f("motive", "I want that startup to do well. They promised me a job."),
            f("item", "I saw the laptop at 7:15, right when its owner left for dinner."),
          ],
        },
        {
          id: "priya", name: "Priya Menon", role: "Accountant", avatar: "👩‍🏫",
          personality: "Precise, dry humour, hates gossip.",
          opening: "I left at 7:10. I was home before any of this happened.",
          isCulprit: false, secret: null,
          facts: [
            f("alibi", "I left the office at 7:10 and was home by 7:40."),
            f("witness", "When I left I checked the room board. Meeting room B had no bookings for the evening."),
            f("motive", "I do the accounts. That laptop is someone else's problem."),
            f("item", "I passed desk 4 at 6:30. The laptop was there."),
          ],
        },
        {
          id: "neel", name: "Neel Shah", role: "Delivery rider", avatar: "🛵",
          personality: "Cheerful, in a rush, has three more orders waiting.",
          opening: "I just dropped off a pizza at reception and left!",
          isCulprit: false, secret: null,
          facts: [
            f("alibi", "I delivered a pizza to reception at 7:25 and left by 7:32."),
            f("witness", "Vikram took the pizza from me at reception at 7:25. He said he was going back to his desk."),
            f("motive", "I don't even know whose laptop it was. I deliver food."),
            f("item", "I never saw any laptop. I only went as far as reception."),
          ],
        },
      ],
      timeline: [
        { time: "7:10 PM", event: "Priya leaves; the room board shows no evening bookings.", knownBy: ["priya"] },
        { time: "7:15 PM", event: "The founder leaves for dinner; laptop on desk 4.", knownBy: ["sana"] },
        { time: "7:25 PM", event: "Neel hands Vikram a pizza at reception.", knownBy: ["neel", "vikram"] },
        { time: "7:30 PM", event: "Vikram takes the laptop from desk 4 into his backpack.", knownBy: ["vikram"] },
        { time: "7:30 PM", event: "Sana sees Vikram walk toward desk 4.", knownBy: ["sana"] },
        { time: "8:00 PM", event: "The founder returns; laptop gone.", knownBy: ["all"] },
      ],
      clues: [
        { id: "c1", title: "Meeting room screen", detail: "Meeting room B's booking screen shows no bookings after 6 PM today.", pointsTo: "vikram", redHerring: false, explanation: "Vikram claims he was in a call in room B, but it was never booked and was dark." },
        { id: "c2", title: "Grey strap fibre", detail: "A grey fibre caught on the charging cable at desk 4 matches Vikram's backpack strap.", pointsTo: "vikram", redHerring: false, explanation: "The laptop went into Vikram's backpack." },
        { id: "c3", title: "Delivery slip", detail: "Signed by Neel Shah at reception, 7:32 PM.", pointsTo: "neel", redHerring: true, explanation: "Neel was in the building at the right time, but never went past reception." },
      ],
      solution: { culpritId: "vikram", proofClueIds: ["c1", "c2"], explanation: "Room B was never booked, Neel and Sana both place Vikram outside it around 7:25-7:30, and the strap fibre shows the laptop went into his backpack. A rival had offered him a job." },
    },
  },
  {
    key: "mural",
    level: 2,
    file: {
      title: "The Ruined Mural",
      setting: "College fest grounds, afternoon before opening night",
      item: "the fest mural",
      crime: "Someone splashed black paint across the freshly finished fest mural at about 4:15 PM.",
      timeOfCrime: "4:15 PM",
      suspects: [
        {
          id: "ishaan", name: "Ishaan Bose", role: "Sponsor representative", avatar: "🕴️",
          personality: "Charming, salesy, always on his phone.",
          opening: "I was in the sponsor tent on a call with my boss. Terrible news about the mural.",
          isCulprit: true, secret: null,
          facts: [
            f("alibi", "At 4:15 I was in the sponsor tent on a call with my boss.", "At 4:15 I was behind the mural with a can of black paint."),
            f("witness", "I didn't notice anyone near the mural.", "I saw Zoya photographing the stage at 4:10, facing away from the mural."),
            f("motive", "The mural looked fantastic. Our brand loved it.", "Our logo was tiny in the corner. If it gets repainted, I can get it made bigger."),
            f("item", "I saw it at 3:30 when the art club finished."),
          ],
        },
        {
          id: "tara", name: "Tara Singh", role: "Art club head", avatar: "🎨",
          personality: "Passionate, dramatic, upset about her artwork.",
          opening: "That mural is MY work. I was washing brushes in the art room.",
          isCulprit: false, secret: null,
          facts: [
            f("alibi", "I was in the art room washing brushes from 4:00 to 4:30."),
            f("witness", "Through the art room window I saw a man in a blue sponsor T-shirt go behind the mural around 4:15."),
            f("motive", "Yes, I argued with the committee about colours. But I'd never ruin my own work."),
            f("item", "We finished it at 3:30. It was still drying."),
          ],
        },
        {
          id: "zoya", name: "Zoya Khan", role: "Fest photographer", avatar: "📸",
          personality: "Calm, precise, notices small details.",
          opening: "I was shooting the dance rehearsal on stage.",
          isCulprit: false, secret: null,
          facts: [
            f("alibi", "I was photographing the dance rehearsal on stage from 4:00 to 4:30."),
            f("witness", "At 4:20 I turned around and saw Ishaan walking fast away from the mural, wiping his hands."),
            f("motive", "Ruined art doesn't make good photos. I'm upset too."),
            f("item", "I photographed the mural at 3:45. It was perfect."),
          ],
        },
        {
          id: "aditya", name: "Aditya Verma", role: "Stage technician", avatar: "🎛️",
          personality: "Grumpy, practical, tired of the fest chaos.",
          opening: "I was fixing speakers. That mural was in my way, but I didn't touch it.",
          isCulprit: false, secret: null,
          facts: [
            f("alibi", "I was fixing speakers on stage from 4:00 to 4:30."),
            f("witness", "I walked past the sponsor tent at 4:15 to get a cable. It was empty."),
            f("motive", "The mural blocks my cable route. Annoying, but whatever."),
            f("item", "I walked past it at 4:00. It was fine."),
          ],
        },
      ],
      timeline: [
        { time: "3:30 PM", event: "The art club finishes the mural.", knownBy: ["tara", "ishaan"] },
        { time: "3:45 PM", event: "Zoya photographs the finished mural.", knownBy: ["zoya"] },
        { time: "4:15 PM", event: "Ishaan splashes black paint on the mural.", knownBy: ["ishaan"] },
        { time: "4:15 PM", event: "Aditya passes the sponsor tent; it is empty.", knownBy: ["aditya"] },
        { time: "4:15 PM", event: "Tara sees a man in a blue sponsor T-shirt go behind the mural.", knownBy: ["tara"] },
        { time: "4:20 PM", event: "Zoya sees Ishaan walking away from the mural wiping his hands.", knownBy: ["zoya"] },
        { time: "4:30 PM", event: "The damage is discovered.", knownBy: ["all"] },
      ],
      clues: [
        { id: "c1", title: "Paint-stained T-shirt", detail: "A blue sponsor T-shirt with fresh black paint on the sleeve, found in the sponsor tent bin.", pointsTo: "ishaan", redHerring: false, explanation: "Only sponsor staff wear that T-shirt, and Ishaan is the only sponsor rep on site." },
        { id: "c2", title: "Ishaan's call log", detail: "Ishaan's phone shows no calls between 3:50 and 4:40.", pointsTo: "ishaan", redHerring: false, explanation: "His 'call with my boss' never happened." },
        { id: "c3", title: "Angry email", detail: "Tara emailed the committee yesterday: 'If you change my colours, I'm done with this mural.'", pointsTo: "tara", redHerring: true, explanation: "Tara was angry, but she was in the art room and would never ruin her own work." },
        { id: "c4", title: "Cable across the path", detail: "A speaker cable runs right along the back of the mural.", pointsTo: "aditya", redHerring: true, explanation: "Explains Aditya's grumbling, nothing more." },
      ],
      solution: { culpritId: "ishaan", proofClueIds: ["c1", "c2"], explanation: "Ishaan's call never happened, the tent was empty at 4:15, and his paint-stained sponsor T-shirt was in the bin. He wanted the mural redone with a bigger logo." },
    },
  },
  {
    key: "recipe",
    level: 3,
    file: {
      title: "The Stolen Masala Recipe",
      setting: "A busy cloud kitchen during the evening rush",
      item: "Chef Raghav's secret masala recipe card",
      crime: "The secret masala recipe card was taken from the office safe at about 6:40 PM.",
      timeOfCrime: "6:40 PM",
      suspects: [
        {
          id: "farhan", name: "Farhan Ali", role: "Sous chef", avatar: "🥘",
          personality: "Warm on the surface, evasive, praises the chef a lot.",
          opening: "I was in the cold store doing the stock count. Chef is like family to me.",
          isCulprit: true, secret: null,
          facts: [
            f("alibi", "At 6:40 I was in the cold store doing the stock count.", "At 6:40 I opened the office safe with the code I'd seen Chef type and took the card."),
            f("witness", "Didn't see anyone. The cold store door was shut.", "Om was mopping by the office at 6:35 and saw me go in."),
            f("motive", "This kitchen is my family. I'd never betray Chef.", "I'm opening my own kitchen next month and wanted the masala recipe."),
            f("item", "Only Chef opens that safe. I've never even seen the card.", "I watched Chef open the safe last week and memorised the code."),
          ],
        },
        {
          id: "raghav", name: "Chef Raghav Pillai", role: "Head chef", avatar: "👨‍🍳",
          personality: "Proud, emotional about the recipe, short-tempered.",
          opening: "That recipe was my grandmother's. I never left the stove.",
          isCulprit: false, secret: null,
          facts: [
            f("alibi", "I was tasting the evening specials at the main stove from 6:15 to 7:00."),
            f("witness", "I didn't leave the stove. Farhan said he'd do the stock count. The cold store keeps a door log."),
            f("motive", "That recipe is my grandmother's. I want it back more than anyone."),
            f("item", "I checked the safe at 6:00. The card was there."),
          ],
        },
        {
          id: "nisha", name: "Nisha Gupta", role: "Delivery manager", avatar: "📦",
          personality: "Brisk, defensive, changes the subject quickly.",
          opening: "I was at the dispatch desk handing out orders. Super busy night.",
          isCulprit: false, secret: "She slipped out at 6:30 to watch a cricket match at the dhaba next door and is scared of losing her job.",
          facts: [
            f("alibi", "I was at the dispatch desk handing out orders until 7.", "I left at 6:30 to watch the cricket match at the dhaba next door."),
            f("witness", "Nothing unusual at dispatch.", "I don't know what happened after 6:30. I wasn't there."),
            f("motive", "I run deliveries. Recipes aren't my business."),
            f("item", "Never seen it. It's always locked in the safe."),
          ],
        },
        {
          id: "leela", name: "Leela Thomas", role: "Social media manager", avatar: "📱",
          personality: "Bubbly, dramatic, films everything.",
          opening: "I was filming reels in the dining area. This is a disaster for the brand!",
          isCulprit: false, secret: null,
          facts: [
            f("alibi", "I was filming reels in the dining area from 6:30 to 7:00."),
            f("witness", "Around 6:45 Farhan came out of the office corridor, not the cold store side. Something was in his apron pocket."),
            f("motive", "That recipe is our whole brand. Losing it ruins my content."),
            f("item", "I filmed Chef holding the card for a reel last month. Not since."),
          ],
        },
        {
          id: "om", name: "Om Prakash", role: "Cleaner", avatar: "🧹",
          personality: "Shy, honest, speaks only when asked.",
          opening: "I was mopping the corridor. I just clean, sir.",
          isCulprit: false, secret: null,
          facts: [
            f("alibi", "I was mopping the corridor by the office from 6:30 to 6:50."),
            f("witness", "At 6:35 Farhan walked past me into the office. He told me to go mop somewhere else."),
            f("motive", "I just clean. Nobody tells me anything about recipes."),
            f("item", "Never seen it."),
          ],
        },
      ],
      timeline: [
        { time: "6:00 PM", event: "Chef checks the safe; the card is there.", knownBy: ["raghav"] },
        { time: "6:30 PM", event: "Nisha slips out to watch cricket next door.", knownBy: ["nisha"] },
        { time: "6:35 PM", event: "Farhan walks past Om into the office.", knownBy: ["farhan", "om"] },
        { time: "6:40 PM", event: "Farhan opens the safe and takes the recipe card.", knownBy: ["farhan"] },
        { time: "6:45 PM", event: "Leela sees Farhan leave the office corridor.", knownBy: ["leela"] },
        { time: "7:05 PM", event: "Chef finds the safe empty.", knownBy: ["all"] },
      ],
      clues: [
        { id: "c1", title: "Cold store door log", detail: "The cold store was not opened between 6:10 and 7:15 PM.", pointsTo: "farhan", redHerring: false, explanation: "Farhan says he was doing a stock count in the cold store. Nobody opened it." },
        { id: "c2", title: "Yellow print on the safe", detail: "A turmeric-yellow fingerprint on the safe dial. Tonight, only the sous chef station used that spice blend.", pointsTo: "farhan", redHerring: false, explanation: "The print came from Farhan's station." },
        { id: "c3", title: "Empty dispatch desk", detail: "Three orders sat uncollected at the dispatch desk from 6:35 to 6:55.", pointsTo: "nisha", redHerring: true, explanation: "Nisha lied about being at dispatch, but she was watching cricket, not opening the safe." },
        { id: "c4", title: "Mop bucket by the office", detail: "A mop bucket was left by the office door.", pointsTo: "om", redHerring: true, explanation: "Om was cleaning there, which is why he saw Farhan." },
      ],
      solution: { culpritId: "farhan", proofClueIds: ["c1", "c2"], explanation: "The cold store was never opened, Om and Leela place Farhan at the office, and his spice blend was on the safe. Nisha lied too, but only to hide her cricket break." },
    },
  },
  {
    key: "scoreboard",
    level: 3,
    file: {
      title: "The Hacked Leaderboard",
      setting: "24-hour hackathon, 2 AM",
      item: "the live hackathon leaderboard",
      crime: "At 2:10 AM someone used the help desk laptop to push Team Byte to #1 on the leaderboard, making them look like cheaters.",
      timeOfCrime: "2:10 AM",
      suspects: [
        {
          id: "simran", name: "Simran Kaur", role: "Team Pixel developer", avatar: "👩‍🔬",
          personality: "Sharp, sweet-sounding, a little too helpful.",
          opening: "I was fast asleep in the nap room. Poor Team Byte!",
          isCulprit: true, secret: null,
          facts: [
            f("alibi", "At 2:10 I was fast asleep in the nap room.", "At 2:10 I was at the help desk laptop, editing the scores."),
            f("witness", "The nap room was dark. I didn't see anyone.", "I saw Aisha asleep on the lounge sofa, so the help desk was empty."),
            f("motive", "We're doing great on our own. Why would we cheat?", "If Team Byte looks like cheaters, they get disqualified and we move up."),
            f("item", "I last checked the leaderboard at midnight. Byte was third."),
          ],
        },
        {
          id: "kunal", name: "Kunal Reddy", role: "Team Byte lead", avatar: "🧑‍💻",
          personality: "Frustrated, logical, keeps saying it makes no sense.",
          opening: "Why would we put ourselves at #1 so obviously? Someone is framing us.",
          isCulprit: false, secret: null,
          facts: [
            f("alibi", "I was debugging with my team at table 7 from 1:30 to 3."),
            f("witness", "Around 2:05 Simran walked past our table toward the help desk with her laptop bag."),
            f("motive", "Putting ourselves at #1 that obviously would get us caught instantly."),
            f("item", "At 1:45 we were third. Then suddenly we were first."),
          ],
        },
        {
          id: "aisha", name: "Aisha Siddiqui", role: "Organiser on night shift", avatar: "🗂️",
          personality: "Stressed, over-explains, avoids eye contact.",
          opening: "I was at the help desk all night. Nobody came by.",
          isCulprit: false, secret: "She dozed off on the lounge sofa during her shift and doesn't want the other organisers to know.",
          facts: [
            f("alibi", "I was at the help desk all night, from 12 to 4.", "I fell asleep on the lounge sofa from about 1:50 to 2:30."),
            f("witness", "Nobody came to the help desk.", "I don't know who came. I was asleep."),
            f("motive", "I just want this hackathon to end without drama."),
            f("item", "The leaderboard looked fine whenever I checked."),
          ],
        },
        {
          id: "rahul", name: "Rahul Kulkarni", role: "Judge", avatar: "🧑‍⚖️",
          personality: "Measured, slow to speak, likes facts.",
          opening: "I was reviewing submissions in the judges' room with the door open.",
          isCulprit: false, secret: null,
          facts: [
            f("alibi", "I was in the judges' room reviewing submissions from 1 to 3, door open."),
            f("witness", "From my desk I can see the nap room door. Nobody went in or out between 1:30 and 2:30."),
            f("motive", "Tampered scores make my job harder. I want the truth."),
            f("item", "I printed the leaderboard at 1 AM for our notes. Byte was third."),
          ],
        },
        {
          id: "manav", name: "Manav Jain", role: "IT volunteer", avatar: "🛠️",
          personality: "Nerdy, talks in technical detail, defensive about his setup.",
          opening: "I was fixing the Wi-Fi router. The leaderboard is my baby, I'd never touch it.",
          isCulprit: false, secret: null,
          facts: [
            f("alibi", "I was fixing the Wi-Fi router in the server corner from 1:45 to 2:20."),
            f("witness", "The help desk admin laptop was left unlocked all night. Anyone could have used it."),
            f("motive", "I built the leaderboard. Someone editing it makes me look bad."),
            f("item", "It refreshes every minute. At 2:11 it suddenly jumped."),
          ],
        },
      ],
      timeline: [
        { time: "1:00 AM", event: "Rahul prints the leaderboard; Byte is third.", knownBy: ["rahul"] },
        { time: "1:50 AM", event: "Aisha falls asleep on the lounge sofa.", knownBy: ["aisha"] },
        { time: "2:05 AM", event: "Simran walks past table 7 toward the help desk.", knownBy: ["simran", "kunal"] },
        { time: "2:10 AM", event: "Simran edits the scores on the help desk laptop.", knownBy: ["simran"] },
        { time: "2:11 AM", event: "The leaderboard jumps; Byte is #1.", knownBy: ["all"] },
        { time: "2:40 AM", event: "Simran signs in to the nap room.", knownBy: ["simran"] },
      ],
      clues: [
        { id: "c1", title: "Nap room sign-in sheet", detail: "Simran Kaur signed in to the nap room at 2:40 AM. No earlier entry.", pointsTo: "simran", redHerring: false, explanation: "Simran says she was asleep there at 2:10, but she only arrived at 2:40." },
        { id: "c2", title: "Sticker on the admin laptop", detail: "A fresh Team Pixel sticker is stuck to the help desk admin laptop's lid.", pointsTo: "simran", redHerring: false, explanation: "Someone from Team Pixel used that laptop." },
        { id: "c3", title: "Team Byte at #1", detail: "The edit put Team Byte on top: the team that seems to gain the most.", pointsTo: "kunal", redHerring: true, explanation: "Too obvious. Byte had everything to lose from looking like cheaters." },
        { id: "c4", title: "Squashed sofa cushion", detail: "The lounge sofa was still warm and squashed at 2:30 AM.", pointsTo: "aisha", redHerring: true, explanation: "Aisha was napping, not at the help desk. She lied, but about sleeping, not the scores." },
      ],
      solution: { culpritId: "simran", proofClueIds: ["c1", "c2"], explanation: "Simran only signed in to the nap room at 2:40, Kunal saw her heading to the help desk at 2:05, and a Team Pixel sticker was on the laptop. She framed Byte to get them disqualified." },
    },
  },
];

export function pickFallback(level: number, avoidKeys: string[] = []): FallbackCase {
  const pool = FALLBACK_CASES.filter((c) => c.level === level);
  const fresh = pool.filter((c) => !avoidKeys.includes(c.key));
  const from = fresh.length ? fresh : pool;
  return from[Math.floor(Math.random() * from.length)];
}
