import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Dictionnaire } from '../../src/core/dictionnaire';
import { lettresDeTouche, normaliserSaisie } from '../../src/core/saisie';
import { dicos } from './aide';

describe('Saisie : accents et ligatures', () => {
  it('retire accents, trémas et cédille', () => {
    expect(normaliserSaisie('élève')).toBe('ELEVE');
    expect(normaliserSaisie('Noël')).toBe('NOEL');
    expect(normaliserSaisie('garçon')).toBe('GARCON');
    expect(normaliserSaisie('ambiguë')).toBe('AMBIGUE');
    expect(normaliserSaisie('forêt')).toBe('FORET');
    expect(normaliserSaisie('où')).toBe('OU');
  });

  it('déplie les ligatures œ et æ, minuscules comme majuscules', () => {
    expect(normaliserSaisie('cœur')).toBe('COEUR');
    expect(normaliserSaisie('ŒUVRE')).toBe('OEUVRE');
    expect(normaliserSaisie('ex æquo')).toBe('EXAEQUO');
    expect(normaliserSaisie('Æ')).toBe('AE');
  });

  it('ignore tout ce qui n\'est pas une lettre', () => {
    expect(normaliserSaisie("aujourd'hui")).toBe('AUJOURDHUI');
    expect(normaliserSaisie('porte-monnaie')).toBe('PORTEMONNAIE');
    expect(normaliserSaisie('×÷ 12 !')).toBe('');
  });

  it('une touche du clavier donne ses lettres, ou rien', () => {
    expect(lettresDeTouche('a')).toBe('A');
    expect(lettresDeTouche('é')).toBe('E');
    expect(lettresDeTouche('œ')).toBe('OE');
    expect(lettresDeTouche('×')).toBe('');
    expect(lettresDeTouche('7')).toBe('');
    expect(lettresDeTouche('Enter')).toBe('');
    expect(lettresDeTouche('Shift')).toBe('');
    expect(lettresDeTouche('')).toBe('');
  });

  it('les mots accentués saisis se retrouvent dans le dictionnaire', () => {
    const { mots } = dicos();
    for (const m of ['cœur', 'sœur', 'œuvre', 'œuf', 'Noël', 'garçon', 'élève', 'fenêtre', 'naïf', 'maïs', 'château', 'leçon', 'théâtre', 'piqûre']) {
      expect(mots.contient(normaliserSaisie(m)), m).toBe(true);
    }
  });
});

describe('Dictionnaire : forme des entrées', () => {
  it('ne contient que des lettres A-Z, de 3 à 10 lettres, triées et sans doublon', () => {
    const liste = Dictionnaire.decoder(readFileSync(new URL('../../src/data/mots.txt', import.meta.url), 'ascii'));
    expect(liste.length).toBeGreaterThan(150_000);
    let prec = '';
    for (const m of liste) {
      if (!/^[A-Z]{3,10}$/.test(m) || m <= prec) throw new Error(`Entrée invalide ou mal triée : « ${m} » après « ${prec} »`);
      prec = m;
    }
    expect(dicos().mots.taille).toBe(liste.length);
    expect(Dictionnaire.decoder('3ABC2D')).toEqual(['ABC', 'ABD']);
  });

  it('refuse les mots trop courts et les préfixes seuls', () => {
    const { mots } = dicos();
    expect(mots.contient('')).toBe(false);
    expect(mots.contient('A')).toBe(false);
    expect(mots.estPrefixe('MAIS')).toBe(true);
    expect(mots.contient('MAISONNETT')).toBe(false);
    expect(mots.contient('MAISON')).toBe(true);
  });

  it('dédoublonne et ignore la casse à la construction', () => {
    const d = Dictionnaire.depuisMots(['chat', 'CHAT', 'Chaton', 'chien']);
    expect(d.taille).toBe(3);
    expect(d.contient('CHAT')).toBe(true);
    expect(d.contient('CHATON')).toBe(true);
    expect(d.contient('CHA')).toBe(false);
    expect(d.estPrefixe('CHA')).toBe(true);
    expect(d.avancer(0, 'QU')).toBe(-1);
  });
});
