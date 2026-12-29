/* Live Marathi Devanagari -> English transliterator (pure JS) */
(function (global) {
  'use strict';

  const WORD_MAP = {
    'लोणी': 'Loni', 'स्वता': 'Self', 'स्वतः': 'Self',
    'सौ': 'Sau', 'सौ.': 'Sau.', 'श्री': 'Shri', 'श्री.': 'Shri.',
    'डॉ': 'Dr', 'डॉ.': 'Dr.', 'कै': 'Late', 'कै.': 'Late',
    'मंदीर': 'Mandir', 'मंदिर': 'Mandir', 'हनुमान': 'Hanuman',
    'महादेव': 'Mahadev', 'मस्जिद': 'Masjid', 'मजीद': 'Masjid',
    'शाळा': 'School', 'जि.प.प्रा.शाळा': 'Z.P. Pri. School',
    'ग्रामपंचायत': 'Gram Panchayat', 'कार्यालय': 'Office',
    'शेख': 'Shaikh', 'सय्यद': 'Sayyad', 'पठाण': 'Pathan',
    'खुरेशी': 'Qureshi', 'पाटील': 'Patil', 'पाटिल': 'Patil',
    'कुलकर्णी': 'Kulkarni', 'बिरादार': 'Biradar', 'केंद्रे': 'Kendre',
    'भुजबळे': 'Bhujbale', 'गायकवाड': 'Gaikwad', 'कांबळे': 'Kamble',
    'फड': 'Phad', 'रायवाड': 'Raywad', 'दावलपुरे': 'Dawalpure',
    'उदासी': 'Udasi', 'भारती': 'Bharti', 'पाचंगे': 'Pachange',
    'सताळे': 'Satale', 'विभुते': 'Vibhute', 'मुंडे': 'Munde',
    'चव्हाण': 'Chavan', 'वाघमारे': 'Waghmare', 'पुजारी': 'Pujari',
    'सूर्यवंशी': 'Suryawanshi', 'सुर्यवंशी': 'Suryawanshi',
    'जोशी': 'Joshi', 'माने': 'Mane', 'जाधव': 'Jadhav',
    'पवार': 'Pawar', 'शिंदे': 'Shinde', 'राठोड': 'Rathod',
    'देशमुख': 'Deshmukh', 'राजेंद्र': 'Rajendra', 'राजेश': 'Rajesh',
    'रामराव': 'Ramrao', 'बालाजी': 'Balaji', 'शिवाजी': 'Shivaji',
    'लक्ष्मण': 'Laxman', 'पांडुरंग': 'Pandurang', 'बाबुराव': 'Baburao',
    'ज्ञानोबा': 'Dnyanoba', 'ज्ञानेश्वर': 'Dnyaneshwar', 'रघुनाथ': 'Raghunath',
    'विश्वनाथ': 'Vishwanath', 'संजय': 'Sanjay', 'अशोक': 'Ashok',
    'गणेश': 'Ganesh', 'प्रकाश': 'Prakash', 'दत्ता': 'Datta',
    'पक्के': 'Pakke', 'कच्चे': 'Kachche', 'घर': 'House',
    'खुली': 'Open', 'जागा': 'Plot', 'पडसर': 'Vacant Land',
    'दुकान': 'Shop', 'उदगीर': 'Udgir', 'लातूर': 'Latur',
  };

  const CONSONANTS = {
    'क':'k','ख':'kh','ग':'g','घ':'gh','ङ':'ng',
    'च':'ch','छ':'chh','ज':'j','झ':'jh','ञ':'ny',
    'ट':'t','ठ':'th','ड':'d','ढ':'dh','ण':'n',
    'त':'t','थ':'th','द':'d','ध':'dh','न':'n',
    'प':'p','फ':'ph','ब':'b','भ':'bh','म':'m',
    'य':'y','र':'r','ल':'l','ळ':'l','व':'v',
    'श':'sh','ष':'sh','स':'s','ह':'h',
  };

  const VOWELS = {
    'अ':'a','आ':'a','इ':'i','ई':'i','उ':'u','ऊ':'u',
    'ऋ':'ri','ए':'e','ऐ':'ai','ओ':'o','औ':'au','ऑ':'o','ॲ':'a',
  };

  const MATRAS = {
    'ा':'a','ि':'i','ी':'i','ु':'u','ू':'u',
    'ृ':'ri','े':'e','ै':'ai','ो':'o','ौ':'au','ॉ':'o','ॅ':'e',
  };

  const DEV_DIGITS = { '०':'0','१':'1','२':'2','३':'3','४':'4','५':'5','६':'6','७':'7','८':'8','९':'9' };

  function normalizeDigits(str) {
    return String(str || '').replace(/[०-९]/g, (d) => DEV_DIGITS[d] || d);
  }

  function translitWord(word) {
    const w = normalizeDigits(word);
    if (!w) return '';
    if (WORD_MAP[w]) return WORD_MAP[w];
    if (!/[\u0900-\u097F]/.test(w)) return w;

    if (w.includes('.')) {
      return w.split('.').map(translitWord).join('.');
    }

    let out = '';
    const n = w.length;
    for (let i = 0; i < n; ) {
      const ch = w[i];
      if (ch === '़') { i++; continue; }
      if (VOWELS[ch]) {
        out += VOWELS[ch];
        i++;
        if (i < n && (w[i] === 'ं' || w[i] === 'ँ')) { out += 'n'; i++; }
        else if (i < n && w[i] === 'ः') { out += 'h'; i++; }
        continue;
      }
      if (CONSONANTS[ch]) {
        let cons = CONSONANTS[ch];
        if (ch === 'ज' && w[i + 1] === '्' && w[i + 2] === 'ञ') { cons = 'dny'; i += 3; }
        else if (ch === 'क' && w[i + 1] === '्' && w[i + 2] === 'ष') { cons = 'ksh'; i += 3; }
        else { i++; if (w[i] === '़') i++; }

        if (w[i] === '्') { out += cons; i++; continue; }
        if (MATRAS[w[i]]) { out += cons + MATRAS[w[i]]; i++; }
        else { out += cons + (i >= n && out.length > 0 ? '' : 'a'); }

        if (w[i] === 'ं' || w[i] === 'ँ') {
          const nxt = w[i + 1] || '';
          out += 'पफबभम'.includes(nxt) ? 'm' : 'n';
          i++;
        } else if (w[i] === 'ः') { out += 'h'; i++; }
        continue;
      }
      if (MATRAS[ch]) { out += MATRAS[ch]; i++; continue; }
      if (ch === 'ं' || ch === 'ँ') { out += 'n'; i++; continue; }
      if (ch === '्') { i++; continue; }
      out += ch;
      i++;
    }
    out = out.replace(/([aeiou])\1+/g, '$1');
    return out ? out[0].toUpperCase() + out.slice(1) : '';
  }

  function transliterate(text) {
    const s = String(text || '').trim().replace(/\s+/g, ' ');
    if (!s || s === '-') return s;
    return s.split(' ').map(translitWord).join(' ');
  }

  global.LoniTranslit = { transliterate, normalizeDigits };
})(window);
