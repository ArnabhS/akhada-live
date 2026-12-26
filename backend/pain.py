"""What Drona does about pain: stop, ask where and how bad, then spare that part or end the match. Never a diagnosis."""

from typing import Literal, NamedTuple

from .languages import LANGUAGES

Part = Literal["nothing", "knee", "leg", "ankle", "hip", "back", "shoulder", "arm", "neck", "chest", "breath", "head", "other"]
HowBad = Literal["unsaid", "mild", "strong"]


class Sore(NamedTuple):
    """What hurt a moment ago, and whether Drona ended with a question about it."""

    part: Part
    asked: bool


# Written by hand, not by the model: advice about pain must never vary or diagnose.
STOP: dict[str, str] = {
    "hi-IN": "रुक जाइए और आराम कीजिए। दर्द बना रहे तो डॉक्टर को दिखाइए।",
    "bn-IN": "থামুন আর বিশ্রাম নিন। ব্যথা না কমলে ডাক্তার দেখান।",
    "ta-IN": "நிறுத்துங்கள், ஓய்வெடுங்கள். வலி தொடர்ந்தால் மருத்துவரைப் பாருங்கள்.",
    "te-IN": "ఆపండి, విశ్రాంతి తీసుకోండి. నొప్పి తగ్గకపోతే డాక్టర్‌ను కలవండి.",
    "mr-IN": "थांबा आणि आराम करा. दुखणं थांबलं नाही तर डॉक्टरांना दाखवा.",
    "gu-IN": "અટકો અને આરામ કરો. દુખાવો ચાલુ રહે તો ડૉક્ટરને બતાવો.",
    "kn-IN": "ನಿಲ್ಲಿಸಿ, ವಿಶ್ರಾಂತಿ ತೆಗೆದುಕೊಳ್ಳಿ. ನೋವು ಮುಂದುವರಿದರೆ ವೈದ್ಯರನ್ನು ಭೇಟಿ ಮಾಡಿ.",
    "ml-IN": "നിർത്തൂ, വിശ്രമിക്കൂ. വേദന തുടർന്നാൽ ഡോക്ടറെ കാണൂ.",
    "pa-IN": "ਰੁਕੋ ਅਤੇ ਆਰਾਮ ਕਰੋ। ਦਰਦ ਬਣਿਆ ਰਹੇ ਤਾਂ ਡਾਕਟਰ ਨੂੰ ਦਿਖਾਓ।",
    "od-IN": "ବନ୍ଦ କରନ୍ତୁ, ବିଶ୍ରାମ ନିଅନ୍ତୁ। ଯନ୍ତ୍ରଣା ରହିଲେ ଡାକ୍ତରଙ୍କୁ ଦେଖାନ୍ତୁ।",
    "en-IN": "Stop and rest. If it keeps hurting, see a doctor.",
}
URGENT: dict[str, str] = {
    "hi-IN": "तुरंत रुक जाइए और बैठ जाइए। ठीक न लगे तो अभी डॉक्टर की मदद लीजिए।",
    "bn-IN": "এখনই থামুন আর বসে পড়ুন। ভালো না লাগলে এখনই ডাক্তারের সাহায্য নিন।",
    "ta-IN": "உடனே நிறுத்தி உட்காருங்கள். சரியாகவில்லை என்றால் இப்போதே மருத்துவ உதவி பெறுங்கள்.",
    "te-IN": "వెంటనే ఆపి కూర్చోండి. బాగా అనిపించకపోతే ఇప్పుడే డాక్టర్ సహాయం తీసుకోండి.",
    "mr-IN": "लगेच थांबा आणि बसा. बरं वाटत नसेल तर आत्ताच डॉक्टरांची मदत घ्या.",
    "gu-IN": "તરત અટકો અને બેસી જાઓ. સારું ન લાગે તો હમણાં જ ડૉક્ટરની મદદ લો.",
    "kn-IN": "ತಕ್ಷಣ ನಿಲ್ಲಿಸಿ ಕುಳಿತುಕೊಳ್ಳಿ. ಸರಿ ಅನಿಸದಿದ್ದರೆ ಈಗಲೇ ವೈದ್ಯರ ಸಹಾಯ ಪಡೆಯಿರಿ.",
    "ml-IN": "ഉടൻ നിർത്തി ഇരിക്കൂ. ഭേദമായില്ലെങ്കിൽ ഇപ്പോൾ തന്നെ ഡോക്ടറുടെ സഹായം തേടൂ.",
    "pa-IN": "ਤੁਰੰਤ ਰੁਕੋ ਅਤੇ ਬੈਠ ਜਾਓ। ਠੀਕ ਨਾ ਲੱਗੇ ਤਾਂ ਹੁਣੇ ਡਾਕਟਰ ਦੀ ਮਦਦ ਲਓ।",
    "od-IN": "ତୁରନ୍ତ ବନ୍ଦ କରି ବସନ୍ତୁ। ଭଲ ନ ଲାଗିଲେ ଏବେ ଡାକ୍ତରଙ୍କ ସାହାଯ୍ୟ ନିଅନ୍ତୁ।",
    "en-IN": "Stop now and sit down. If you do not feel better, get medical help right away.",
}
WHERE: dict[str, str] = {
    "en-IN": "Stop there. Where does it hurt, and is it a little or a lot?",
    "hi-IN": "रुक जाइए। दर्द कहाँ है, और थोड़ा है या ज़्यादा?",
    "bn-IN": "থামুন। ব্যথা কোথায়, আর অল্প না বেশি?",
    "ta-IN": "நிறுத்துங்கள். எங்கே வலிக்கிறது, கொஞ்சமா அதிகமா?",
    "te-IN": "ఆపండి. నొప్పి ఎక్కడ ఉంది, కొంచెమా ఎక్కువా?",
    "mr-IN": "थांबा. कुठे दुखतंय, आणि थोडं की जास्त?",
    "gu-IN": "અટકો. ક્યાં દુખે છે, અને થોડું કે વધારે?",
    "kn-IN": "ನಿಲ್ಲಿಸಿ. ಎಲ್ಲಿ ನೋವಿದೆ, ಸ್ವಲ್ಪವೋ ಹೆಚ್ಚೋ?",
    "ml-IN": "നിർത്തൂ. എവിടെയാണ് വേദന, കുറച്ചാണോ കൂടുതലാണോ?",
    "pa-IN": "ਰੁਕੋ। ਦਰਦ ਕਿੱਥੇ ਹੈ, ਅਤੇ ਥੋੜ੍ਹਾ ਹੈ ਜਾਂ ਜ਼ਿਆਦਾ?",
    "od-IN": "ବନ୍ଦ କରନ୍ତୁ। କେଉଁଠି କଷ୍ଟ ହେଉଛି, ଅଳ୍ପ ନା ବେଶୀ?",
}
HOW_MUCH: dict[str, str] = {
    "en-IN": "Stop there. Is the pain a little or a lot?",
    "hi-IN": "रुक जाइए। दर्द थोड़ा है या ज़्यादा?",
    "bn-IN": "থামুন। ব্যথা অল্প না বেশি?",
    "ta-IN": "நிறுத்துங்கள். வலி கொஞ்சமா அதிகமா?",
    "te-IN": "ఆపండి. నొప్పి కొంచెమా ఎక్కువా?",
    "mr-IN": "थांबा. थोडं दुखतंय की जास्त?",
    "gu-IN": "અટકો. થોડું દુખે છે કે વધારે?",
    "kn-IN": "ನಿಲ್ಲಿಸಿ. ನೋವು ಸ್ವಲ್ಪವೋ ಹೆಚ್ಚೋ?",
    "ml-IN": "നിർത്തൂ. വേദന കുറച്ചാണോ കൂടുതലാണോ?",
    "pa-IN": "ਰੁਕੋ। ਦਰਦ ਥੋੜ੍ਹਾ ਹੈ ਜਾਂ ਜ਼ਿਆਦਾ?",
    "od-IN": "ବନ୍ଦ କରନ୍ତୁ। କଷ୍ଟ ଅଳ୍ପ ନା ବେଶୀ?",
}
SPARE: dict[str, str] = {
    "en-IN": "Then we rest that part. From now on we do only this, slowly: {name}. If it hurts again, stop. If the pain stays, see a doctor.",
    "hi-IN": "तो उस हिस्से को आराम देते हैं। अब सिर्फ़ यह करेंगे, धीरे-धीरे: {name}। फिर दर्द हो तो रुक जाइए। दर्द बना रहे तो डॉक्टर को दिखाइए।",
    "bn-IN": "তাহলে ওই জায়গাটাকে বিশ্রাম দিই। এখন শুধু এটা করব, আস্তে আস্তে: {name}। আবার ব্যথা হলে থামুন। ব্যথা না কমলে ডাক্তার দেখান।",
    "ta-IN": "அப்படியானால் அந்த இடத்துக்கு ஓய்வு கொடுப்போம். இனி இதை மட்டும் மெதுவாகச் செய்வோம்: {name}. மறுபடி வலித்தால் நிறுத்துங்கள். வலி தொடர்ந்தால் மருத்துவரைப் பாருங்கள்.",
    "te-IN": "అయితే ఆ భాగానికి విశ్రాంతి ఇద్దాం. ఇక ఇది మాత్రమే నెమ్మదిగా చేద్దాం: {name}. మళ్లీ నొప్పి వస్తే ఆపండి. నొప్పి తగ్గకపోతే డాక్టర్‌ను కలవండి.",
    "mr-IN": "मग त्या भागाला आराम देऊया. आता फक्त हेच हळूहळू करूया: {name}. पुन्हा दुखलं तर थांबा. दुखणं थांबलं नाही तर डॉक्टरांना दाखवा.",
    "gu-IN": "તો એ ભાગને આરામ આપીએ. હવે ફક્ત આ ધીમે ધીમે કરીશું: {name}. ફરી દુખે તો અટકો. દુખાવો ચાલુ રહે તો ડૉક્ટરને બતાવો.",
    "kn-IN": "ಹಾಗಾದರೆ ಆ ಭಾಗಕ್ಕೆ ವಿಶ್ರಾಂತಿ ಕೊಡೋಣ. ಇನ್ನು ಇದನ್ನು ಮಾತ್ರ ನಿಧಾನವಾಗಿ ಮಾಡೋಣ: {name}. ಮತ್ತೆ ನೋವಾದರೆ ನಿಲ್ಲಿಸಿ. ನೋವು ಮುಂದುವರಿದರೆ ವೈದ್ಯರನ್ನು ಭೇಟಿ ಮಾಡಿ.",
    "ml-IN": "എങ്കിൽ ആ ഭാഗത്തിന് വിശ്രമം കൊടുക്കാം. ഇനി ഇതു മാത്രം പതുക്കെ ചെയ്യാം: {name}. വീണ്ടും വേദനിച്ചാൽ നിർത്തൂ. വേദന തുടർന്നാൽ ഡോക്ടറെ കാണൂ.",
    "pa-IN": "ਤਾਂ ਉਸ ਹਿੱਸੇ ਨੂੰ ਆਰਾਮ ਦਿੰਦੇ ਹਾਂ। ਹੁਣ ਸਿਰਫ਼ ਇਹ ਕਰਾਂਗੇ, ਹੌਲੀ-ਹੌਲੀ: {name}। ਫਿਰ ਦਰਦ ਹੋਵੇ ਤਾਂ ਰੁਕੋ। ਦਰਦ ਬਣਿਆ ਰਹੇ ਤਾਂ ਡਾਕਟਰ ਨੂੰ ਦਿਖਾਓ।",
    "od-IN": "ତେବେ ସେହି ଅଂଶକୁ ବିଶ୍ରାମ ଦେବା। ଏବେ କେବଳ ଏହା ଧୀରେ ଧୀରେ କରିବା: {name}। ପୁଣି କଷ୍ଟ ହେଲେ ବନ୍ଦ କରନ୍ତୁ। ଯନ୍ତ୍ରଣା ରହିଲେ ଡାକ୍ତରଙ୍କୁ ଦେଖାନ୍ତୁ।",
}
STRONG: dict[str, str] = {
    "en-IN": "Then no more exercise today. End the match and rest. If it does not get better, see a doctor.",
    "hi-IN": "तो आज और कसरत नहीं। मैच ख़त्म करके आराम कीजिए। ठीक न हो तो डॉक्टर को दिखाइए।",
    "bn-IN": "তাহলে আজ আর ব্যায়াম নয়। ম্যাচ শেষ করে বিশ্রাম নিন। না কমলে ডাক্তার দেখান।",
    "ta-IN": "அப்படியானால் இன்று பயிற்சி போதும். ஆட்டத்தை முடித்து ஓய்வெடுங்கள். சரியாகவில்லை என்றால் மருத்துவரைப் பாருங்கள்.",
    "te-IN": "అయితే ఈరోజు ఇక వ్యాయామం వద్దు. మ్యాచ్ ముగించి విశ్రాంతి తీసుకోండి. తగ్గకపోతే డాక్టర్‌ను కలవండి.",
    "mr-IN": "मग आज आणखी व्यायाम नको. सामना संपवून आराम करा. बरं वाटलं नाही तर डॉक्टरांना दाखवा.",
    "gu-IN": "તો આજે હવે કસરત નહીં. મેચ પૂરી કરીને આરામ કરો. સારું ન થાય તો ડૉક્ટરને બતાવો.",
    "kn-IN": "ಹಾಗಾದರೆ ಇಂದು ಇನ್ನು ವ್ಯಾಯಾಮ ಬೇಡ. ಪಂದ್ಯ ಮುಗಿಸಿ ವಿಶ್ರಾಂತಿ ತೆಗೆದುಕೊಳ್ಳಿ. ಕಡಿಮೆಯಾಗದಿದ್ದರೆ ವೈದ್ಯರನ್ನು ಭೇಟಿ ಮಾಡಿ.",
    "ml-IN": "എങ്കിൽ ഇന്ന് ഇനി വ്യായാമം വേണ്ട. മത്സരം അവസാനിപ്പിച്ച് വിശ്രമിക്കൂ. ഭേദമായില്ലെങ്കിൽ ഡോക്ടറെ കാണൂ.",
    "pa-IN": "ਤਾਂ ਅੱਜ ਹੋਰ ਕਸਰਤ ਨਹੀਂ। ਮੈਚ ਖ਼ਤਮ ਕਰਕੇ ਆਰਾਮ ਕਰੋ। ਠੀਕ ਨਾ ਹੋਵੇ ਤਾਂ ਡਾਕਟਰ ਨੂੰ ਦਿਖਾਓ।",
    "od-IN": "ତେବେ ଆଜି ଆଉ ବ୍ୟାୟାମ ନୁହେଁ। ମ୍ୟାଚ୍ ଶେଷ କରି ବିଶ୍ରାମ ନିଅନ୍ତୁ। ଭଲ ନ ହେଲେ ଡାକ୍ତରଙ୍କୁ ଦେଖାନ୍ତୁ।",
}
# As the app names them on screen.
NAMES: dict[str, dict[str, str]] = {
    "en-IN": {"armRaises": "Arm raises", "squats": "Squats"},
    "hi-IN": {"armRaises": "हाथ ऊपर उठाना", "squats": "स्क्वाट"},
    "bn-IN": {"armRaises": "হাত ওপরে তোলা", "squats": "স্কোয়াট"},
    "ta-IN": {"armRaises": "கைகளை உயர்த்துதல்", "squats": "ஸ்குவாட்"},
    "te-IN": {"armRaises": "చేతులు పైకెత్తడం", "squats": "స్క్వాట్స్"},
    "mr-IN": {"armRaises": "हात वर उचलणे", "squats": "स्क्वॉट"},
    "gu-IN": {"armRaises": "હાથ ઊંચા કરવા", "squats": "સ્ક્વોટ"},
    "kn-IN": {"armRaises": "ಕೈ ಮೇಲೆತ್ತುವುದು", "squats": "ಸ್ಕ್ವಾಟ್"},
    "ml-IN": {"armRaises": "കൈ ഉയർത്തൽ", "squats": "സ്ക്വാട്ട്"},
    "pa-IN": {"armRaises": "ਬਾਹਾਂ ਉੱਪਰ ਚੁੱਕਣਾ", "squats": "ਸਕੁਐਟ"},
    "od-IN": {"armRaises": "ହାତ ଉପରକୁ ଉଠାଇବା", "squats": "ସ୍କ୍ୱାଟ୍"},
}
assert all(set(lines) == set(LANGUAGES) for lines in (STOP, URGENT, WHERE, HOW_MUCH, SPARE, STRONG, NAMES))

URGENT_PARTS = {"chest", "breath", "head"}

# Exercises that leave a sore part alone. For any other part, the only safe choice is to stop. Also in changes.ts.
SAFE: dict[str, str] = {"knee": "armRaises", "leg": "armRaises", "ankle": "armRaises", "hip": "armRaises", "shoulder": "squats", "arm": "squats"}


def pain_reply(part: Part, how_bad: HowBad, before: Part | None, language: str) -> dict[str, str]:
    """The next step. `before` is the part they were already talking about, or None if this is the first they say of it."""

    def step(name: str, text: dict[str, str]) -> dict[str, str]:
        return {"action": "pain", "part": part, "step": name, "text": text[language]}

    if part in URGENT_PARTS:
        return step("urgent", URGENT)
    if how_bad == "strong":
        return step("strong", STRONG)
    if part == "other":
        return step("where", WHERE) if before is None else step("stop", STOP)
    if part not in SAFE:
        return step("stop", STOP)
    if how_bad == "unsaid":
        # Asked once already and still not clear: play it safe.
        return step("howMuch", HOW_MUCH) if before in (None, "other") else step("stop", STOP)
    return {**step("spare", SPARE), "text": SPARE[language].format(name=NAMES[language][SAFE[part]])}
