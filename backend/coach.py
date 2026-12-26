"""Turns tracked reps into the words sent to Sarvam.

The browser sends numbers and fixed names only, never free text, so a shared
link cannot be used as an open chatbot.
"""

from typing import Literal

from pydantic import BaseModel, Field

from .languages import LANGUAGES, LanguageCode

Exercise = Literal["squats", "jumpingJacks", "armRaises", "pushups"]
Check = Literal["depth", "back", "knees", "hands", "feet", "height", "elbows", "chest", "hips"]

EXERCISES: dict[str, str] = {
    "squats": "squats",
    "jumpingJacks": "jumping jacks",
    "armRaises": "overhead arm raises",
    "pushups": "push-ups",
}
HOW_TO: dict[str, str] = {
    "squats": "stand with feet shoulder-width apart, sit back and down until the thighs are level with the floor, "
    "keep the chest up and the knees out, then stand up",
    "jumpingJacks": "jump the feet wide while swinging both hands above the head, then jump back with the arms down",
    "armRaises": "stand tall, lift both straight arms until they point up, then lower them slowly",
    "pushups": "both hands on the floor, body straight, bend the elbows to go down, then push up",
}
FAULTS: dict[str, str] = {
    "depth": "did not go low enough",
    "back": "leaned too far forward, chest dropped",
    "knees": "knees caved inwards",
    "hands": "hands did not reach overhead",
    "feet": "feet did not jump wide enough",
    "height": "arms did not reach all the way up",
    "elbows": "elbows were bent",
    "chest": "the elbows did not bend enough, so the chest stayed too high",
    "hips": "hips were out of line, the body must stay straight from shoulders to knees",
}


RIVALS: dict[str, str] = {
    "chhotu": "Chhotu Chela, a cheeky beginner who blames luck",
    "bijli": "Bijli Bai, a lightning-quick show-off",
    "rustam": "Rustam, a proud old champion of few words",
}

# Sarvam-105B mixes these up in Tamil ("bend your knees" for a push-up) and is vague in Malayalam,
# so it is given the word, and a line about elbows that names only knees is not used.
ELBOW_WORDS: dict[str, tuple[str, str]] = {
    "ta-IN": ("முழங்கை", "முழங்கால்"),
    "ml-IN": ("കൈമുട്ട്", "കാൽമുട്ട്"),
}
ELBOW_STEMS: dict[str, str] = {"ta-IN": "முழங்கை", "ml-IN": "കൈമുട്ട"}

COMBO_AT = 5  # the same number as in frontend/src/match/combo.ts


class Rival(BaseModel):
    """The bot rival's clean reps in the whole match, and the player's own."""

    id: Literal["chhotu", "bijli", "rustam"]
    clean: int = Field(ge=0, le=300)
    player: int = Field(ge=0, le=300)


class Race(BaseModel):
    """A 60-second race against a recorded run: the player's own best one, or the first bot rival."""

    against: Literal["self", "chhotu"]
    clean: int = Field(ge=0, le=300)
    left: int = Field(ge=0, le=60)


class Moment(BaseModel):
    language: LanguageCode
    kind: Literal["start", "rep", "roundOver", "matchOver"]
    exercise: Exercise
    rep: int = Field(ge=0, le=100)
    target: int = Field(ge=1, le=100)
    clean: int = Field(ge=0, le=300)
    faults: list[Check] = Field(default_factory=list, max_length=3)
    # Clean reps in a row with this one, or the run that this bad rep ended.
    combo: int = Field(default=0, ge=0, le=300)
    rival: Rival | None = None
    race: Race | None = None
    # Before a round: explain the move or, with faults, how to fix the practice rep.
    demo: bool = False

    @property
    def on_fire(self) -> bool:
        """Points count double, so the commentator gets louder."""
        return self.combo >= COMBO_AT and not self.faults


class CloseCall(BaseModel):
    exercise: Exercise
    rep: int = Field(ge=1, le=100)
    check: Literal["depth", "hands", "height", "chest"]
    measured: int = Field(ge=0, le=180)
    standard: int = Field(ge=0, le=180)


def commentary_prompt(moment: Moment) -> tuple[str, str]:
    language = LANGUAGES[moment.language].name
    system = " ".join(
        [
            f"You are a much-loved local cricket commentator calling a home workout live in {language}.",
            f"Say {'two short, simple sentences, at most 28 words' if moment.demo else 'exactly one short line, at most 16 words'}, "
            f"in everyday spoken {language} in its native script.",
            "Think in the language; do not translate from English. Everyday English gym words are fine.",
            "Shout with joy, as if the crowd is on its feet. Vary how you begin."
            if moment.on_fire
            else "Sound warm and clear, like a patient coach."
            if moment.demo
            else "Sound excited, in short bursts, and vary how you begin.",
            "Speak to the player as 'you'. Never call them by a name, a nickname, 'mate', 'dear' or any word for their looks, "
            "skin, age or gender: you cannot see them.",
            "Say only what the facts below say. Do not add faults, tips, numbers or events of your own.",
            "Tease warmly, but never mention the person's body, weight or appearance, and never insult them.",
            "Give no medical advice.",
            "Reply with the line only: no quotes, emoji, labels or translation.",
        ]
    )
    exercise = EXERCISES[moment.exercise]
    if moment.race:
        facts = _race_facts(moment, moment.race)
    elif moment.kind == "start" and moment.demo and moment.faults:
        faults = "; ".join(FAULTS[fault] for fault in moment.faults)
        facts = (
            f"Facts: the player just did a practice rep of {exercise}, and the form was not right: {faults}. "
            f"The right way: {HOW_TO[moment.exercise]}. "
            "Task: in the first sentence, tell them kindly how to fix only that mistake. In the second, ask for one more try."
        )
    elif moment.kind == "start" and moment.demo:
        facts = (
            f"Facts: the player is about to learn {exercise}. How to do it: {HOW_TO[moment.exercise]}. "
            "Task: in the first sentence, give those steps as direct instructions, adding no other body position. "
            "In the second, ask them to do one whole rep, start to finish, along with you. Do not describe the screen."
        )
    elif moment.kind == "start":
        facts = f"Facts: a round of {moment.target} {exercise} starts now. Task: send the player off with excitement."
    elif moment.kind == "rep":
        left = max(0, moment.target - moment.rep)
        facts = f"Facts: {exercise}, rep {moment.rep} of {moment.target} is done, {left} to go. "
        if moment.faults:
            faults = "; ".join(FAULTS[fault] for fault in moment.faults)
            facts += f"Fault on this rep: {faults}. Task: call that fault and say how to fix it."
            if moment.combo >= COMBO_AT:
                facts += f" It also ended a run of {moment.combo} clean reps in a row, so mention that."
        elif moment.on_fire:
            facts += (
                f"That makes {moment.combo} clean reps in a row, and points now count double. "
                "Task: celebrate the run. Do not correct anything."
            )
        else:
            facts += "The rep was clean. Task: praise it. Do not correct anything."
    elif moment.kind == "roundOver":
        facts = (
            f"Facts: the round is over. {moment.rep} {exercise} done, {moment.clean} of them clean. "
            "Task: sum up the round and send the player for a short rest."
        )
    else:
        facts = f"Facts: the whole match is over with {moment.clean} clean reps. Task: close the show and congratulate the player."
    if moment.language in ELBOW_WORDS and "elbow" in facts:
        elbow, knee = ELBOW_WORDS[moment.language]
        facts += f" The {language} word for elbow is {elbow}, and for knee {knee}. Never swap them."
    return system, facts + _rival_facts(moment)


def names_wrong_joint(moment: Moment, line: str) -> bool:
    """A push-up or arm raise tip that never says elbow, in a language where the model says knee instead."""
    stem = ELBOW_STEMS.get(moment.language)
    about_elbows = moment.faults[:1] in (["elbows"], ["chest"]) or (moment.demo and moment.exercise == "pushups" and not moment.faults)
    return bool(stem and about_elbows and stem not in line)


# Plain English lines for when Sarvam-105B cannot write one. Mayura puts them into the player's
# language. Keep them short and literal: it garbles slang, and a wrong form tip could hurt someone.
BACKUP_HOW_TO: dict[str, str] = {
    "squats": "Stand with your feet apart. Bend your knees and sit down low. Then stand up.",
    "jumpingJacks": "Jump and spread your feet. Raise both hands above your head. Then jump back.",
    "armRaises": "Stand straight. Raise both arms above your head. Then lower them slowly.",
    "pushups": "Put your hands on the floor. Keep your body straight. Bend your elbows and go down. Then push up.",
}
BACKUP_TIPS: dict[str, str] = {
    "depth": "Bend your knees more and go lower.",
    "back": "Lift your chest and keep your back straight.",
    "knees": "Keep your knees wide apart.",
    "hands": "Raise both hands above your head.",
    "feet": "Jump with your feet wider apart.",
    "height": "Raise your arms straight up.",
    "elbows": "Keep your elbows straight.",
    "chest": "Bend your elbows more and go lower.",
    "hips": "Keep your back and hips in a straight line.",
}
BACKUP_LINES: dict[str, str] = {
    "start": "Get ready. Let's begin!",
    "rep": "Very good! Keep going.",
    "roundOver": "This round is complete. Take some rest.",
    "matchOver": "The match is complete. Well done!",
}


# Backup lines that are not machine-translated: Mayura said "knees" for elbows in Punjabi. The tips are
# the same words as advice_* in frontend/src/i18n.
FIXED_BACKUP: dict[str, dict[str, str]] = {
    "hi-IN": {
        "pushups": "दोनों हाथ ज़मीन पर रखो और शरीर सीधा रखो। कोहनियाँ मोड़कर नीचे जाओ, फिर ऊपर आओ।",
        "chest": "कोहनियाँ और मोड़ो, जब तक छाती ज़मीन के पास न आए।",
        "hips": "कंधों से घुटनों तक शरीर एक सीध में रखो।",
        "elbows": "बाँहें उठाते समय कोहनियाँ सीधी रखो।",
    },
    "bn-IN": {
        "pushups": "দুই হাত মেঝেতে রাখো আর শরীর সোজা রাখো। কনুই ভাঁজ করে নিচে নামো, তারপর ওপরে ওঠো।",
        "chest": "কনুই আরও ভাঁজ করো, যতক্ষণ না বুক মেঝের কাছে আসে।",
        "hips": "কাঁধ থেকে হাঁটু পর্যন্ত শরীর এক সোজা লাইনে রাখো।",
        "elbows": "হাত তোলার সময় কনুই সোজা রাখুন।",
    },
    "ta-IN": {
        "pushups": "இரண்டு கைகளையும் தரையில் வை, உடலை நேராக வை. முழங்கைகளை மடக்கிக் கீழே போ, பிறகு மேலே வா.",
        "chest": "மார்பு தரைக்கு அருகில் வரும் வரை முழங்கைகளை இன்னும் மடக்கு.",
        "hips": "தோளிலிருந்து முழங்கால் வரை உடலை ஒரே நேர்கோட்டில் வை.",
        "elbows": "கைகளை உயர்த்தும்போது முழங்கைகளை நேராக வையுங்கள்.",
    },
    "te-IN": {
        "pushups": "రెండు చేతులు నేలపై పెట్టు, శరీరాన్ని నిటారుగా ఉంచు. మోచేతులు వంచి కిందికి వెళ్ళు, తర్వాత పైకి రా.",
        "chest": "ఛాతీ నేల దగ్గరికి వచ్చే వరకు మోచేతులు ఇంకా వంచు.",
        "hips": "భుజాల నుండి మోకాళ్ళ వరకు శరీరాన్ని ఒకే సరళ రేఖలో ఉంచు.",
        "elbows": "చేతులు ఎత్తేటప్పుడు మోచేతులు నిటారుగా ఉంచండి.",
    },
    "mr-IN": {
        "pushups": "दोन्ही हात जमिनीवर ठेव आणि शरीर सरळ ठेव. कोपरे वाकवून खाली जा, मग वर ये.",
        "chest": "छाती जमिनीजवळ येईपर्यंत कोपरे अजून वाकव.",
        "hips": "खांद्यापासून गुडघ्यापर्यंत शरीर एका सरळ रेषेत ठेव.",
        "elbows": "हात वर नेताना कोपर सरळ ठेवा.",
    },
    "gu-IN": {
        "pushups": "બંને હાથ જમીન પર રાખો અને શરીર સીધું રાખો. કોણી વાળીને નીચે જાઓ, પછી ઉપર આવો.",
        "chest": "છાતી જમીનની નજીક આવે ત્યાં સુધી કોણી વધુ વાળો.",
        "hips": "ખભાથી ઘૂંટણ સુધી શરીર એક સીધી લાઇનમાં રાખો.",
        "elbows": "હાથ ઊંચા કરતી વખતે કોણી સીધી રાખો.",
    },
    "kn-IN": {
        "pushups": "ಎರಡೂ ಕೈಗಳನ್ನು ನೆಲದ ಮೇಲೆ ಇಡು, ದೇಹವನ್ನು ನೇರವಾಗಿ ಇಡು. ಮೊಣಕೈ ಬಗ್ಗಿಸಿ ಕೆಳಗೆ ಹೋಗು, ನಂತರ ಮೇಲೆ ಬಾ.",
        "chest": "ಎದೆ ನೆಲದ ಹತ್ತಿರ ಬರುವವರೆಗೆ ಮೊಣಕೈಗಳನ್ನು ಇನ್ನಷ್ಟು ಬಗ್ಗಿಸು.",
        "hips": "ಭುಜದಿಂದ ಮೊಣಕಾಲಿನವರೆಗೆ ದೇಹವನ್ನು ಒಂದೇ ನೇರ ಸಾಲಿನಲ್ಲಿ ಇಡು.",
        "elbows": "ಕೈ ಎತ್ತುವಾಗ ಮೊಣಕೈ ನೇರವಾಗಿಡಿ.",
    },
    "ml-IN": {
        "pushups": "രണ്ടു കൈകളും തറയിൽ വയ്ക്കൂ, ശരീരം നേരെ വയ്ക്കൂ. കൈമുട്ടുകൾ മടക്കി താഴേക്ക് പോകൂ, പിന്നെ മുകളിലേക്ക് വരൂ.",
        "chest": "നെഞ്ച് തറയ്ക്ക് അടുത്തെത്തും വരെ കൈമുട്ടുകൾ ഇനിയും മടക്കൂ.",
        "hips": "തോൾ മുതൽ കാൽമുട്ട് വരെ ശരീരം ഒരേ നേർരേഖയിൽ വയ്ക്കൂ.",
        "elbows": "കൈ ഉയർത്തുമ്പോൾ കൈമുട്ട് നേരെ വയ്ക്കൂ.",
    },
    "pa-IN": {
        "pushups": "ਦੋਵੇਂ ਹੱਥ ਜ਼ਮੀਨ ਉੱਤੇ ਰੱਖੋ ਅਤੇ ਸਰੀਰ ਸਿੱਧਾ ਰੱਖੋ। ਕੂਹਣੀਆਂ ਮੋੜ ਕੇ ਹੇਠਾਂ ਜਾਓ, ਫਿਰ ਉੱਪਰ ਆਓ।",
        "chest": "ਕੂਹਣੀਆਂ ਹੋਰ ਮੋੜੋ, ਜਦੋਂ ਤੱਕ ਛਾਤੀ ਜ਼ਮੀਨ ਦੇ ਨੇੜੇ ਨਾ ਆਵੇ।",
        "hips": "ਮੋਢਿਆਂ ਤੋਂ ਗੋਡਿਆਂ ਤੱਕ ਸਰੀਰ ਇੱਕ ਸੇਧ ਵਿੱਚ ਰੱਖੋ।",
        "elbows": "ਬਾਹਾਂ ਚੁੱਕਦੇ ਸਮੇਂ ਕੂਹਣੀਆਂ ਸਿੱਧੀਆਂ ਰੱਖੋ।",
    },
    "od-IN": {
        "pushups": "ଦୁଇ ହାତ ଚଟାଣରେ ରଖ ଓ ଶରୀର ସିଧା ରଖ। କହୁଣି ଭାଙ୍ଗି ତଳକୁ ଯାଅ, ତା'ପରେ ଉପରକୁ ଆସ।",
        "chest": "ଛାତି ଚଟାଣ ପାଖକୁ ଆସିବା ଯାଏ କହୁଣି ଆହୁରି ଭାଙ୍ଗ।",
        "hips": "କାନ୍ଧରୁ ଆଣ୍ଠୁ ଯାଏ ଶରୀରକୁ ଗୋଟିଏ ସିଧା ଧାଡ଼ିରେ ରଖ।",
        "elbows": "ହାତ ଉଠାଇବା ବେଳେ କହୁଣୀ ସିଧା ରଖନ୍ତୁ।",
    },
}


def fixed_backup(moment: Moment) -> str | None:
    """A ready line in the player's language, where a translation cannot be trusted."""
    lines = FIXED_BACKUP.get(moment.language, {})
    if moment.kind in ("start", "rep") and moment.faults:
        return lines.get(moment.faults[0])
    return lines.get(moment.exercise) if moment.demo else None


def backup_line(moment: Moment) -> str:
    if moment.kind in ("start", "rep") and moment.faults:
        return BACKUP_TIPS[moment.faults[0]]
    if moment.demo:
        return BACKUP_HOW_TO[moment.exercise]
    return BACKUP_LINES[moment.kind]


def _race_facts(moment: Moment, race: Race) -> str:
    exercise = EXERCISES[moment.exercise]
    own = race.against == "self"
    rival = "their own best run so far, replayed as a ghost" if own else f"a made-up bot rival, {RIVALS['chhotu']}"
    short = "their own best run" if own else "the bot rival Chhotu Chela"
    if moment.kind == "start":
        return (
            f"Facts: a one-minute race of {exercise} is about to start. The player races {rival}. Only clean reps count. "
            "Task: send the player off with excitement and say who they race."
        )
    score = f"{moment.clean} clean reps for the player, {race.clean} for {'the best run at the same point' if own and moment.kind == 'rep' else 'the best run' if own else 'the rival'}"
    if moment.kind != "rep":
        result = "beat" if moment.clean > race.clean else "finished level with" if moment.clean == race.clean else "did not beat"
        return f"Facts: the one-minute race of {exercise} is over. The player {result} {short}: {score}. Task: say how it ended and praise the effort."
    if moment.faults:
        faults = "; ".join(FAULTS[fault] for fault in moment.faults)
        return (
            f"Facts: in a one-minute race of {exercise}, the last rep did not count. Fault on this rep: {faults}. "
            "Task: call that fault and say how to fix it. Do not mention the score."
        )
    # In words: with the exact seconds, the line is already wrong once it is spoken.
    stage = "still early" if race.left > 40 else "about halfway" if race.left > 15 else "in its last seconds"
    lead = "ahead of" if moment.clean > race.clean else "behind" if moment.clean < race.clean else "level with"
    return (
        f"Facts: a one-minute race of {exercise}, {stage}. The last rep was clean. "
        f"At this moment the player is {lead} {short}: {score}. Task: call the race. Do not correct anything."
    )


def _rival_facts(moment: Moment) -> str:
    rival = moment.rival
    if not rival:
        return ""
    name = RIVALS[rival.id]
    if moment.kind == "start":
        return f" The player is up against a made-up bot rival: {name}. Name the rival."
    score = f"{rival.player} clean reps for the player, {rival.clean} for the rival"
    if moment.kind == "matchOver":
        result = "The player beat" if rival.player > rival.clean else "The player did not beat"
        return f" {result} the bot rival {name}: {score}. Say who won and name the rival."
    lead = "ahead of" if rival.player > rival.clean else "behind" if rival.player < rival.clean else "level with"
    return f" In the whole match the player is {lead} the bot rival {name}: {score}. You may mention the race."


def umpire_question(call: CloseCall) -> dict[str, str]:
    standard = {
        "depth": f"The knee bent to {call.measured} degrees at the lowest point. A clean squat bends to "
        f"{call.standard} degrees or less; a smaller number is deeper.",
        "hands": f"The arms rose to {call.measured} degrees. A clean rep reaches {call.standard} degrees or more.",
        "chest": f"The elbow bent to {call.measured} degrees at the lowest point. A clean push-up bends to "
        f"{call.standard} degrees or less; a smaller number is deeper.",
        "height": f"The arms rose to {call.measured} degrees. A clean rep reaches {call.standard} degrees or more.",
    }[call.check]
    return {
        "state": f"Exercise: {EXERCISES[call.exercise]}. {standard} Every other form check passed. "
        "The camera measurement can be wrong by about 8 degrees.",
        "question": "Should the umpire count this as a clean rep?",
        "yes": "The rep meets the standard, or misses it by less than the camera could be wrong",
        "no": "The rep clearly misses the standard",
    }
