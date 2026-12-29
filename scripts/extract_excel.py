import json
import os
import re
import sys
import openpyxl

sys.stdout.reconfigure(encoding="utf-8")

EXCEL_PATH = r"d:\xampp\htdocs\GT\Gs Book Loni.xlsx"
OUT_DIR = r"d:\xampp\htdocs\GT\data"
os.makedirs(OUT_DIR, exist_ok=True)

# Exact Marathi word / honorific / common surname & village dictionary
WORD_MAP = {
    "लोणी": "Loni",
    "स्वता": "Self",
    "स्वतः": "Self",
    "सौ": "Sau",
    "सौ.": "Sau.",
    "श्री": "Shri",
    "श्री.": "Shri.",
    "डॉ": "Dr",
    "डॉ.": "Dr.",
    "कै": "Late",
    "कै.": "Late",
    "कु": "Ku",
    "कु.": "Ku.",
    "पिता": "Father",
    "बिन": "S/o",
    "मंदीर": "Mandir",
    "मंदिर": "Mandir",
    "हनुमान": "Hanuman",
    "मारुती": "Maruti",
    "मारोती": "Maroti",
    "महादेव": "Mahadev",
    "विठ्ठल": "Vitthal",
    "रुक्मिणी": "Rukmini",
    "गणपती": "Ganpati",
    "मस्जिद": "Masjid",
    "मजीद": "Masjid",
    "मशीद": "Masjid",
    "कब्रस्तान": "Kabristan",
    "शाळा": "School",
    "प्रा.शाळा": "Pri. School",
    "जि.प.प्रा.शाळा": "Z.P. Pri. School",
    "जि.प.": "Z.P.",
    "प्रा.": "Pri.",
    "माध्यमिक": "Secondary",
    "ग्रामपंचायत": "Gram Panchayat",
    "ग्रा.पं.": "G.P.",
    "कार्यालय": "Office",
    "समाजमंदीर": "Samaj Mandir",
    "समाजमंदिर": "Samaj Mandir",
    "अंगणवाडी": "Anganwadi",
    "पाणी": "Water",
    "रस्ता": "Road",
    "सरकारी": "Govt.",
    "सार्वजनिक": "Public",
    "देवस्थान": "Devasthan",
    "ट्रस्ट": "Trust",
    "शेख": "Shaikh",
    "सय्यद": "Sayyad",
    "पठाण": "Pathan",
    "खुरेशी": "Qureshi",
    "मोहम्मद": "Mohammad",
    "मोहमद": "Mohammad",
    "महंमद": "Mohammad",
    "अहमद": "Ahmad",
    "इस्माईल": "Ismail",
    "ईस्माइल": "Ismail",
    "उस्मान": "Usman",
    "हबीब": "Habib",
    "महेबुब": "Mahebub",
    "शफी": "Shafi",
    "गफुर": "Gafur",
    "रज्जाक": "Rajjak",
    "रज्जाकसाब": "Rajjaksab",
    "सत्तार": "Sattar",
    "अब्दुल": "Abdul",
    "रशीद": "Rashid",
    "जकिर": "Zakir",
    "शौकत": "Shaukat",
    "जुबेर": "Zuber",
    "हशमी": "Hashmi",
    "हाजी": "Haji",
    "साजिद": "Sajid",
    "मस्तानसाब": "Mastansab",
    "पिरसाब": "Pirsab",
    "चांदसाब": "Chandsab",
    "याकुबसाब": "Yakubsab",
    "फतरूसाब": "Fatarusab",
    "फतरू": "Fataru",
    "मिठुसाब": "Mithusab",
    "मुमताजबी": "Mumtazbi",
    "लतीफाबी": "Latifabi",
    "जुबेदाबी": "Zubedabi",
    "कौसरबी": "Kausarbi",
    "अलिमाबी": "Alimabi",
    "रूकसाना": "Ruksana",
    "सैलानी": "Sailani",
    "शाहीन": "Shahin",
    "शिफा": "Shifa",
    "बेगम": "Begum",
    "रायवाड": "Raywad",
    "फड": "Phad",
    "उदासी": "Udasi",
    "भारती": "Bharti",
    "पाचंगे": "Pachange",
    "दावलपुरे": "Dawalpure",
    "पुरी": "Puri",
    "सताळे": "Satale",
    "केंद्रे": "Kendre",
    "भुजबळे": "Bhujbale",
    "विभुते": "Vibhute",
    "मुंडे": "Munde",
    "बिरादार": "Biradar",
    "पाटील": "Patil",
    "पाटिल": "Patil",
    "कुलकर्णी": "Kulkarni",
    "सूर्यवंशी": "Suryawanshi",
    "सुर्यवंशी": "Suryawanshi",
    "चव्हाण": "Chavan",
    "वाघमारे": "Waghmare",
    "पुजारी": "Pujari",
    "गायकवाड": "Gaikwad",
    "कांबळे": "Kamble",
    "जोशी": "Joshi",
    "माने": "Mane",
    "तेलंगे": "Telange",
    "हैबतपुरे": "Haibatpure",
    "सुंदाळे": "Sundale",
    "येमले": "Yemale",
    "माचोळे": "Machole",
    "साकोळकर": "Sakolkar",
    "देशमुख": "Deshmukh",
    "जाधव": "Jadhav",
    "पवार": "Pawar",
    "शिंदे": "Shinde",
    "राठोड": "Rathod",
    "सोलापुरे": "Solapure",
    "पटवारी": "Patwari",
    "बावंचे": "Bawanche",
    "मदनुरे": "Madnure",
    "मुळे": "Mule",
    "बस्वराज": "Baswaraj",
    "बसवराज": "Baswaraj",
    "राजेंद्र": "Rajendra",
    "नरसिंग": "Narsing",
    "रघुनाथ": "Raghunath",
    "लक्ष्मण": "Laxman",
    "नागोराव": "Nagorao",
    "पांडुरंग": "Pandurang",
    "बाबुराव": "Baburao",
    "विश्वनाथ": "Vishwanath",
    "संग्राम": "Sangram",
    "ज्ञानोबा": "Dnyanoba",
    "ज्ञानेश्वर": "Dnyaneshwar",
    "शिवाजी": "Shivaji",
    "एकनाथ": "Eknath",
    "उमाकांत": "Umakant",
    "मनीषा": "Manisha",
    "प्रमोद": "Pramod",
    "धनराज": "Dhanraj",
    "सूर्यकांत": "Suryakant",
    "बालाजी": "Balaji",
    "विजयकुमार": "Vijaykumar",
    "प्रकाश": "Prakash",
    "दत्ता": "Datta",
    "बाबु": "Babu",
    "गोविंद": "Govind",
    "गोंविद": "Govind",
    "सखाराम": "Sakharam",
    "रामराव": "Ramrao",
    "यशवंतराव": "Yashwantrao",
    "केरबा": "Kerba",
    "पंडित": "Pandit",
    "राजकुमार": "Rajkumar",
    "मनोहर": "Manohar",
    "प्रेमदास": "Premdas",
    "रामदास": "Ramdas",
    "गणेश": "Ganesh",
    "वामनराव": "Wamanrao",
    "नामदेव": "Namdev",
    "शंकर": "Shankar",
    "संजय": "Sanjay",
    "सुभाष": "Subhash",
    "अशोक": "Ashok",
    "दयानंद": "Dayanand",
    "प्रभु": "Prabhu",
    "अंकुश": "Ankush",
    "महेश": "Mahesh",
    "छाया": "Chhaya",
    "शिला": "Shila",
    "सुमित्रा": "Sumitra",
    "सुमन": "Suman",
    "सगुणाबाई": "Sagunabai",
    "मंगलाबाई": "Mangalabai",
    "गयाबाई": "Gayabai",
    "पार्वतीबाई": "Parvatibai",
    "कमलबाई": "Kamalabai",
    "गंगाबाई": "Gangabai",
    "नरसाबाई": "Narsabai",
    "कांताबाई": "Kantabai",
    "सत्यभामा": "Satyabhama",
    "प्रयागबाई": "Prayagbai",
    "सोजरबाई": "Sojarbai",
    "निर्मला": "Nirmala",
    "नंदा": "Nanda",
}

CONSONANTS = {
    "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "ng",
    "च": "ch", "छ": "chh", "ज": "j", "झ": "jh", "ञ": "ny",
    "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n",
    "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
    "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m",
    "य": "y", "र": "r", "ल": "l", "ळ": "l", "व": "v",
    "श": "sh", "ष": "sh", "स": "s", "ह": "h",
    "क़": "q", "ख़": "kh", "ग़": "gh", "ज़": "z", "ड़": "d", "ढ़": "dh", "फ़": "f",
}

VOWELS = {
    "अ": "a", "आ": "a", "इ": "i", "ई": "i", "उ": "u", "ऊ": "u",
    "ऋ": "ri", "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au",
    "ऑ": "o", "ॲ": "a",
}

MATRAS = {
    "ा": "a", "ि": "i", "ी": "i", "ु": "u", "ू": "u",
    "ृ": "ri", "े": "e", "ै": "ai", "ो": "o", "ौ": "au",
    "ॉ": "o", "ॅ": "e",
}

DIGITS_MAP = str.maketrans("०१२३४५६७८९", "0123456789")
VIRAMA = "्"
ANUSVARA = "ं"
CHANDRABINDU = "ँ"
VISARGA = "ः"
NUKTA = "़"


def translit_word(word: str) -> str:
    if not word:
        return ""
    w = word.translate(DIGITS_MAP)
    if w in WORD_MAP:
        return WORD_MAP[w]
    # Handle trailing/leading punctuation preserving exact dictionary lookup
    m = re.match(r"^([^\w\u0900-\u097F]*)(.*?)([^\w\u0900-\u097F]*)$", w, re.UNICODE)
    if not m:
        return w
    lead, core, trail = m.groups()
    if not core:
        return w
    if core in WORD_MAP:
        return lead + WORD_MAP[core] + trail
    if core + "." in WORD_MAP and trail == ".":
        return lead + WORD_MAP[core + "."]
    # Dotted abbreviations like जि.प.प्रा.शाळा
    if "." in core and any("\u0900" <= ch <= "\u097F" for ch in core):
        parts = core.split(".")
        return lead + ".".join(translit_word(p) for p in parts) + trail

    # If no Devanagari chars, return as-is
    if not any("\u0900" <= ch <= "\u097F" for ch in core):
        return w

    # Marathi-aware syllable parser
    n = len(core)
    out = []
    i = 0
    while i < n:
        ch = core[i]
        # Skip nukta standalone
        if ch == NUKTA:
            i += 1
            continue
        if ch in VOWELS:
            out.append(VOWELS[ch])
            i += 1
            if i < n and core[i] in (ANUSVARA, CHANDRABINDU):
                out.append("n")
                i += 1
            elif i < n and core[i] == VISARGA:
                out.append("h")
                i += 1
            continue
        if ch in CONSONANTS:
            # Handle common Marathi conjuncts
            if ch == "ज" and i + 2 < n and core[i + 1] == VIRAMA and core[i + 2] == "ञ":
                cons = "dny"
                i += 3
            elif ch == "क" and i + 2 < n and core[i + 1] == VIRAMA and core[i + 2] == "ष":
                cons = "ksh"
                i += 3
            else:
                cons = CONSONANTS[ch]
                i += 1
                if i < n and core[i] == NUKTA:
                    i += 1

            # Check virama / matra
            if i < n and core[i] == VIRAMA:
                out.append(cons)
                i += 1
                continue
            elif i < n and core[i] in MATRAS:
                out.append(cons + MATRAS[core[i]])
                i += 1
            else:
                # Schwa rule: drop inherent 'a' at end of word unless single consonant
                is_end = (i >= n)
                if is_end and len(out) > 0:
                    out.append(cons)
                else:
                    # Slight heuristic: drop schwa before a final consonant+matra only in 4+ char words sparingly
                    out.append(cons + "a")

            if i < n and core[i] in (ANUSVARA, CHANDRABINDU):
                nxt = core[i + 1] if i + 1 < n else ""
                if nxt in ("प", "फ", "ब", "भ", "म"):
                    out.append("m")
                else:
                    out.append("n")
                i += 1
            elif i < n and core[i] == VISARGA:
                out.append("h")
                i += 1
            continue
        if ch in MATRAS:
            out.append(MATRAS[ch])
            i += 1
            continue
        if ch in (ANUSVARA, CHANDRABINDU):
            out.append("n")
            i += 1
            continue
        if ch == VIRAMA:
            i += 1
            continue
        out.append(ch)
        i += 1

    res = "".join(out)
    # Clean Marathi suffix/spelling polish
    res = res.replace("ao", "ao")
    res = re.sub(r"([aeiou])\1+", r"\1", res)
    if res and res[0].isalpha():
        res = res[0].upper() + res[1:]
    return lead + res + trail


def transliterate(text: str) -> str:
    if not text:
        return ""
    s = re.sub(r"\s+", " ", str(text).strip())
    if not s or s == "-":
        return s
    tokens = s.split(" ")
    return " ".join(translit_word(t) for t in tokens)


def to_num(v, default=0.0):
    if v is None:
        return default
    if isinstance(v, (int, float)):
        return float(v)
    s = str(v).strip().translate(DIGITS_MAP)
    if s == "" or s == "-":
        return default
    try:
        return float(s)
    except ValueError:
        return default


def clean_str(v):
    if v is None:
        return ""
    return re.sub(r"[\t\r\n]+", " ", str(v)).strip()


def norm_prop(v):
    s = clean_str(v).translate(DIGITS_MAP)
    # Remove trailing .0 if numeric float came from Excel
    if re.fullmatch(r"\d+\.0", s):
        s = s[:-2]
    return s


print("Loading workbook...")
wb = openpyxl.load_workbook(EXCEL_PATH, data_only=True)

# 1. Extract basic GP metadata (for header & official extracts only)
ws_gp = wb.worksheets[0]
gp_meta = {
    "gpNameMr": "ग्रामपंचायत कार्यालय, लोणी",
    "gpNameEn": "Gram Panchayat Karyalay, Loni",
    "villageMr": "लोणी",
    "villageEn": "Loni",
    "talukaMr": "उदगीर",
    "talukaEn": "Udgir",
    "districtMr": "लातूर",
    "districtEn": "Latur",
    "stateMr": "महाराष्ट्र",
    "stateEn": "Maharashtra",
    "financialYear": "2024-2025",
    "lgdCode": "179972",
    "districtLgd": "481",
    "blockLgd": "4440",
    "villageCode": "561014",
    "pan": "AAALG9164H",
    "email": "grampanchayatloni1962@gmail.com",
    "sourceFile": "Gs Book Loni.xlsx",
}

# 2. Extract Namuna 8 (Sheet 2)
ws8 = wb["नमूना नं ८"]
namuna8 = []
anomalies = []

for r in range(3, ws8.max_row + 1):
    prop_raw = ws8.cell(r, 6).value
    owner_raw = ws8.cell(r, 7).value
    has_prop = prop_raw is not None and clean_str(prop_raw) != ""
    has_owner = owner_raw is not None and clean_str(owner_raw) != ""
    if not has_prop and not has_owner:
        continue

    sr = int(to_num(ws8.cell(r, 1).value, len(namuna8) + 1))
    gp = clean_str(ws8.cell(r, 2).value) or "लोणी"
    plot_no = clean_str(ws8.cell(r, 3).value)
    lgd = clean_str(ws8.cell(r, 5).value) or "179972"
    prop_no = norm_prop(prop_raw)
    owner_mr = clean_str(owner_raw)
    occ_mr = clean_str(ws8.cell(r, 8).value) or "स्वता"
    len_ft_raw = ws8.cell(r, 9).value
    wid_ft_raw = ws8.cell(r, 10).value
    len_m_raw = ws8.cell(r, 11).value
    wid_m_raw = ws8.cell(r, 12).value
    rate = to_num(ws8.cell(r, 14).value, 10.76)
    mobile = clean_str(ws8.cell(r, 17).value)
    if mobile == "-":
        mobile = ""
    aadhar = clean_str(ws8.cell(r, 18).value)
    if aadhar == "-":
        aadhar = ""
    addr_mr = clean_str(ws8.cell(r, 19).value) or "लोणी"

    # Track non-numeric L/W like '42,46'
    note = ""
    for lbl, val in [("Width (ft)", wid_ft_raw), ("Length (ft)", len_ft_raw)]:
        if val is not None and clean_str(val) != "":
            try:
                float(str(val).strip().translate(DIGITS_MAP))
            except ValueError:
                note = f"Excel {lbl} had non-numeric value: '{clean_str(val)}'"
                anomalies.append({
                    "sheet": "namuna8",
                    "type": "invalid_dimension",
                    "excelRow": r,
                    "propNo": prop_no,
                    "messageMr": f"मालमत्ता {prop_no}: लांबी/रुंदी मध्ये अवैध मूल्य '{clean_str(val)}'",
                    "messageEn": f"Property {prop_no}: Invalid dimension value '{clean_str(val)}' in Excel row {r}",
                })

    rec = {
        "id": f"n8_{len(namuna8) + 1}",
        "srNo": sr,
        "gpMr": gp,
        "gpEn": transliterate(gp),
        "plotNo": plot_no,
        "lgdCode": lgd,
        "propNo": prop_no,
        "ownerMr": owner_mr,
        "ownerEn": transliterate(owner_mr),
        "occupierMr": occ_mr,
        "occupierEn": transliterate(occ_mr),
        "lenFt": to_num(len_ft_raw, 0),
        "widFt": to_num(wid_ft_raw, 0),
        "lenM": to_num(len_m_raw, 0),
        "widM": to_num(wid_m_raw, 0),
        "rate": rate if rate > 0 else 10.76,
        "mobile": mobile,
        "aadhar": aadhar,
        "addrMr": addr_mr,
        "addrEn": transliterate(addr_mr),
        "note": note,
        "excelRow": r,
    }
    namuna8.append(rec)

# 3. Extract Namuna 9 (Sheet 3)
ws9 = wb["नमूना नं ९"]
namuna9 = []

for r in range(7, ws9.max_row + 1):
    sr_val = ws9.cell(r, 1).value
    if sr_val is not None and "TOTAL" in str(sr_val).upper():
        break
    prop_raw = ws9.cell(r, 3).value
    owner_raw = ws9.cell(r, 4).value
    has_prop = prop_raw is not None and clean_str(prop_raw) != ""
    has_owner = owner_raw is not None and clean_str(owner_raw) != ""
    if not has_prop and not has_owner:
        continue

    sr = int(to_num(sr_val, len(namuna9) + 1))
    desc_mr = clean_str(ws9.cell(r, 2).value)
    prop_no = norm_prop(prop_raw)
    owner_mr = clean_str(owner_raw)

    d_house_arr = round(to_num(ws9.cell(r, 5).value, 0), 2)
    d_house_cur = round(to_num(ws9.cell(r, 6).value, 0), 2)
    d_light_arr = round(to_num(ws9.cell(r, 8).value, 0), 2)
    d_light_cur = round(to_num(ws9.cell(r, 9).value, 0), 2)
    d_health_arr = round(to_num(ws9.cell(r, 11).value, 0), 2)
    d_health_cur = round(to_num(ws9.cell(r, 12).value, 0), 2)
    d_water_arr = round(to_num(ws9.cell(r, 14).value, 0), 2)
    d_water_cur = round(to_num(ws9.cell(r, 15).value, 0), 2)

    receipt_info = clean_str(ws9.cell(r, 18).value)
    c_house_arr = round(to_num(ws9.cell(r, 19).value, 0), 2)
    c_house_cur = round(to_num(ws9.cell(r, 20).value, 0), 2)
    c_light_arr = round(to_num(ws9.cell(r, 22).value, 0), 2)
    c_light_cur = round(to_num(ws9.cell(r, 23).value, 0), 2)
    c_health_arr = round(to_num(ws9.cell(r, 25).value, 0), 2)
    c_health_cur = round(to_num(ws9.cell(r, 26).value, 0), 2)
    c_water_arr = round(to_num(ws9.cell(r, 28).value, 0), 2)
    c_water_cur = round(to_num(ws9.cell(r, 29).value, 0), 2)

    rebate = round(to_num(ws9.cell(r, 31).value, 0), 2)
    rebate_order = clean_str(ws9.cell(r, 37).value)

    # Flag the exact Excel missing formula row (row 14 col J)
    if r == 14 and (ws9.cell(r, 10).value is None or ws9.cell(r, 10).value == ""):
        anomalies.append({
            "sheet": "namuna9",
            "type": "formula_fixed",
            "excelRow": r,
            "propNo": prop_no,
            "messageMr": f"मालमत्ता {prop_no} ({owner_mr}): मूळ Excel मध्ये विजकर एकूण सूत्र (J14) गहाळ होते; येथे ₹{int(d_light_arr + d_light_cur)} आपोआप दुरुस्त केले.",
            "messageEn": f"Property {prop_no} ({transliterate(owner_mr)}): Missing Light Tax total formula (J14) in Excel; auto-corrected to ₹{int(d_light_arr + d_light_cur)}.",
        })

    rec = {
        "id": f"n9_{len(namuna9) + 1}",
        "srNo": sr,
        "descMr": desc_mr,
        "descEn": transliterate(desc_mr),
        "propNo": prop_no,
        "ownerMr": owner_mr,
        "ownerEn": transliterate(owner_mr),
        "demand": {
            "houseArr": d_house_arr,
            "houseCur": d_house_cur,
            "lightArr": d_light_arr,
            "lightCur": d_light_cur,
            "healthArr": d_health_arr,
            "healthCur": d_health_cur,
            "waterArr": d_water_arr,
            "waterCur": d_water_cur,
        },
        "receiptNo": receipt_info,
        "receiptDate": "",
        "collection": {
            "houseArr": c_house_arr,
            "houseCur": c_house_cur,
            "lightArr": c_light_arr,
            "lightCur": c_light_cur,
            "healthArr": c_health_arr,
            "healthCur": c_health_cur,
            "waterArr": c_water_arr,
            "waterCur": c_water_cur,
        },
        "rebate": rebate,
        "rebateOrder": rebate_order,
        "excelRow": r,
    }
    namuna9.append(rec)

# Also record exact N9-only '3032 P' anomaly
p8_set = set(x["propNo"] for x in namuna8 if x["propNo"])
p9_set = set(x["propNo"] for x in namuna9 if x["propNo"])
only_n9 = sorted(list(p9_set - p8_set))
if only_n9:
    anomalies.append({
        "sheet": "namuna9",
        "type": "prop_mismatch",
        "excelRow": 3268,
        "propNo": ", ".join(only_n9),
        "messageMr": f"नमुना ९ मध्ये '{', '.join(only_n9)}' क्रमांकाच्या नोंदी आहेत ज्या नमुना ८ मध्ये रिकाम्या/अतिरिक्त आहेत.",
        "messageEn": f"Namuna 9 contains '{', '.join(only_n9)}' records that are blank or extra in Namuna 8.",
    })

# Summary sanity stats
tot_demand = sum(
    sum(x["demand"].values()) for x in namuna9
)
tot_house_arr = sum(x["demand"]["houseArr"] for x in namuna9)
tot_house_cur = sum(x["demand"]["houseCur"] for x in namuna9)
tot_light_arr = sum(x["demand"]["lightArr"] for x in namuna9)
tot_light_cur = sum(x["demand"]["lightCur"] for x in namuna9)
tot_health_arr = sum(x["demand"]["healthArr"] for x in namuna9)
tot_health_cur = sum(x["demand"]["healthCur"] for x in namuna9)
tot_water_arr = sum(x["demand"]["waterArr"] for x in namuna9)
tot_water_cur = sum(x["demand"]["waterCur"] for x in namuna9)

payload = {
    "meta": gp_meta,
    "anomalies": anomalies,
    "namuna8": namuna8,
    "namuna9": namuna9,
}

json_path = os.path.join(OUT_DIR, "loni-data.json")
with open(json_path, "w", encoding="utf-8") as f:
    json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))

js_path = os.path.join(OUT_DIR, "loni-data.js")
with open(js_path, "w", encoding="utf-8") as f:
    f.write("/* Auto-generated from Gs Book Loni.xlsx (Namuna No. 8 & 9 ONLY) */\n")
    f.write("window.LONI_SEED_DATA = ")
    json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
    f.write(";\n")

print(f"Extracted Namuna 8: {len(namuna8)} records")
print(f"Extracted Namuna 9: {len(namuna9)} records")
print(f"Reconciled Grand Demand: ₹{tot_demand:,.0f}")
print(f"  House Tax : Arrears={tot_house_arr:,.0f}  Current={tot_house_cur:,.0f}  Total={tot_house_arr+tot_house_cur:,.0f}")
print(f"  Light Tax : Arrears={tot_light_arr:,.0f}  Current={tot_light_cur:,.0f}  Total={tot_light_arr+tot_light_cur:,.0f}")
print(f"  Health Tax: Arrears={tot_health_arr:,.0f}  Current={tot_health_cur:,.0f}  Total={tot_health_arr+tot_health_cur:,.0f}")
print(f"  Water Tax : Arrears={tot_water_arr:,.0f}  Current={tot_water_cur:,.0f}  Total={tot_water_arr+tot_water_cur:,.0f}")
print(f"JSON size: {os.path.getsize(json_path)/1024:.1f} KB, JS size: {os.path.getsize(js_path)/1024:.1f} KB")
print("Sample transliterations:")
for x in namuna8[:12]:
    print(f"  {x['propNo']:>5} | {x['ownerMr']} -> {x['ownerEn']}")
