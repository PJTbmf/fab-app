# how written words are turned into words to say (the same rules Miss Bell's lesson lines used), plus names the voice model stumbles on
import re
FR = {'1/2':'one half','1/3':'one third','2/3':'two thirds','1/4':'one quarter','2/4':'two quarters','3/4':'three quarters','1/5':'one fifth','2/5':'two fifths','3/5':'three fifths','4/5':'four fifths','1/6':'one sixth','5/6':'five sixths','1/8':'one eighth','3/8':'three eighths','5/8':'five eighths','7/8':'seven eighths','1/10':'one tenth','3/10':'three tenths','7/10':'seven tenths','9/10':'nine tenths','1/100':'one hundredth'}
PL = {'2':'halves','3':'thirds','4':'quarters','5':'fifths','6':'sixths','8':'eighths','10':'tenths','100':'hundredths'}
NS = {'2':'twos','3':'threes','4':'fours','5':'fives','6':'sixes','7':'sevens','8':'eights','9':'nines','10':'tens','11':'elevens','12':'twelves','100':'hundreds','1000':'thousands'}
UN = {'mm':'millimetre','cm':'centimetre','km':'kilometre','kg':'kilogram','ml':'millilitre','m':'metre','g':'gram'}
NAMES = [(r'Gaudí', 'Gowdy'), (r'(?i)trencadís', 'trenkadeess'), (r'Güell', 'Gwell'), (r'\bIX\b', 'I, X'), (r'\bVIII\b', 'V, I, I, I'), (r'\bVR\b', 'V, R'), (r'shaduf', 'shadoof'), (r'\bChaire\b', 'Kye-reh'), (r'\bSalve\b', 'Salway'), (r'\bchiton\b', 'kyton'), (r'\bNakht\b', 'Nahkt'), (r'\bLED\b', 'L E D'), (r'ar[êe]te', 'a-ret'), (r'(\d) ?°C\b', r'\1 degrees Celsius')]
def frac(m):
    a, b = m.group(1), m.group(2)
    return FR.get(a + '/' + b) or (a + ' ' + PL[b] if b in PL else a + ' over ' + b)
def unit(m):
    n, u = m.group(1), m.group(2)
    return n + ' ' + UN[u] + ('' if n == '1' else 's')
def speak(t):
    for a, b in NAMES: t = re.sub(a, b, t)
    if 'Roman' in t: t = re.sub(r'\b[IVXLCDM]{2,}\b', lambda m: ', '.join(m.group(0)), t)
    t = re.sub(r'(\d+)\s*/\s*(\d+)', frac, t)
    t = re.sub(r'(?<![\d\)]\s)(?<![\d\)])−\s*(\d)', r'negative \1', t)
    t = t.replace('⭐', 'one star').replace('→', ', becomes, ').replace(' · ', '. ')
    t = re.sub(r'\[ ?\]', ' blank ', t)
    t = re.sub(r'\b1 cm²', '1 square centimetre', t).replace('cm²', ' square centimetres').replace('m²', ' square metres').replace('²', ' squared')
    t = re.sub(r'\b(\d+)s\b', lambda m: NS.get(m.group(1), m.group(0)), t)
    t = re.sub(r'\b(\d[\d,]*) ?(mm|cm|km|kg|ml|m|g)\b', unit, t)
    t = t.replace('×', ' times ').replace('÷', ' divided by ').replace('=', ' equals ').replace('+', ' add ').replace('−', ' subtract ').replace(' – ', ', ').replace('–', ' to ')
    t = re.sub(r'(\d+)°', r'\1 degrees', t)
    t = re.sub(r'£1\b(?!\.\d)', '1 pound', t); t = re.sub(r'£1\.(\d\d)', r'1 pound \1', t); t = re.sub(r'£(\d+)\.(\d\d)', r'\1 pounds \2', t); t = re.sub(r'£(\d+)', r'\1 pounds', t)
    t = re.sub(r'\b(\d+)p\b', r'\1 p', t)
    t = t.replace('“', '"').replace('”', '"').replace('’', "'").replace('‘', "'").replace('…', '...')
    t = re.sub(r'[\U0001F000-\U0001FAFF☀-➿⬀-⯿️‍]', '', t)
    t = re.sub(r'\s+', ' ', t).strip()
    return t if re.search(r'[.!?"\')]$', t) else t + '.'
