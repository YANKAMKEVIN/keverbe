#!/usr/bin/env python3
"""Construit le dictionnaire de KEVERBE.

Source : paquet npm `an-array-of-french-words` (MIT) + fréquences `wordfreq` (pip).
Sortie :
  src/data/mots.txt     tous les mots jouables (3 à 10 lettres, A-Z), codage par préfixe
  src/data/courants.txt mots courants (zipf >= 3.0), même codage : indices, bot « humain »

Codage par préfixe : liste triée, chaque mot = <chiffre n> + suffixe, où n est le
nombre de lettres partagées avec le mot précédent (0-9).
"""
import json, re, unicodedata, pathlib, sys

RACINE = pathlib.Path(__file__).resolve().parent.parent
SOURCE = RACINE / 'node_modules/an-array-of-french-words/index.json'
SEUIL_COURANT = 3.0
# Mots grossiers ou injurieux exclus (jeu tout public). Motifs ancrés au début du mot.
EXCLUS = re.compile(
    r'^(PUTAIN|PUTES?$|PUTASS|ENCUL|NIQU|CONNARD|CONNASS|CONS?$|CONNES?$|COUILL|MERD|EMMERD|DEMERD|'
    r'ENFOIR|BOUGNOUL|BICOT|YOUPIN|GOUINE|TAPETTES?$|NEGRES?$|NEGRESSES?$|BITES?$|CHIER|CHIASS|CHIOTT|'
    r'FOUTRE|FOUTU|NICHON|NIBARD|BIROUTE|BRANLETTE|BRANLEUR|BRANLEUSE|ZOBS?$|PEDES?$|PEDOQUE|BORDEL|'
    r'SALOPES?$|SALOPARD|SALOPERIE|SALAUD|ENFLURE|BATARD|CUL$|CULS$|TROUDUC|PINE$|PINES$|'
    r'CHATTES?$|TEUB|KEUF|NAZI|SODOMI|PORNO|SUCEUR|SUCEUSE|PISSES?$|PISSER|PISSEUR|PISSEUSE|CRETINE?S?$|GOGOLS?$|MONGOL)'
)

def norm(s: str) -> str:
    s = s.replace('œ', 'oe').replace('Œ', 'OE').replace('æ', 'ae').replace('Æ', 'AE')
    s = unicodedata.normalize('NFD', s)
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return s.upper()

def encode(mots):
    out, prec = [], ''
    for m in mots:
        n = 0
        while n < min(len(m), len(prec), 9) and m[n] == prec[n]:
            n += 1
        out.append(f'{n}{m[n:]}')
        prec = m
    return ''.join(out)

def main():
    try:
        from wordfreq import zipf_frequency
    except ImportError:
        sys.exit('pip install wordfreq')
    brut = json.loads(SOURCE.read_text(encoding='utf-8'))
    freq = {}
    for mot in brut:
        n = norm(mot)
        if not re.fullmatch('[A-Z]{3,10}', n) or re.search('Q(?!U)', n) or EXCLUS.match(n):
            continue
        freq[n] = max(freq.get(n, 0.0), zipf_frequency(mot, 'fr'))
    tous = sorted(freq)
    courants = sorted(m for m, f in freq.items() if f >= SEUIL_COURANT)
    (RACINE / 'src/data/mots.txt').write_text(encode(tous), encoding='ascii')
    (RACINE / 'src/data/courants.txt').write_text(encode(courants), encoding='ascii')
    print(f'{len(tous)} mots, {len(courants)} courants')

if __name__ == '__main__':
    main()
