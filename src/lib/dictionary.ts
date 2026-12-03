export interface TrieNode {
  children: Map<string, TrieNode>;
  word?: string;
}

export const signature = (word: string) => [...word].sort().join("");

export class Dictionary {
  readonly byLength = new Map<number, string[]>();
  private letters = new Map<number, Map<string, Set<string>>>();
  private positions = new Map<number, Map<string, Set<string>>>();
  private anagrams = new Map<number, Map<string, string[]>>();
  private tries = new Map<number, TrieNode>();

  constructor(words: string[] = []) {
    const buckets = new Map<number, string[]>();
    for (const value of words) {
      const word = value.toLowerCase();
      if (!/^[a-z]+$/.test(word)) continue;
      const list = buckets.get(word.length) ?? [];
      list.push(word);
      buckets.set(word.length, list);
    }
    for (const [length, list] of buckets) this.add(length, list);
  }

  add(length: number, words: string[]) {
    this.byLength.set(length, [...new Set(words)].sort());
    this.positions.delete(length);
    this.letters.delete(length);
    this.anagrams.delete(length);
    this.tries.delete(length);
  }

  matchingSignature(letters: string): string[] {
    const length = letters.length;
    if (!this.anagrams.has(length)) {
      const index = new Map<string, string[]>();
      for (const word of this.byLength.get(length) ?? []) {
        const key = signature(word);
        const list = index.get(key) ?? [];
        list.push(word);
        index.set(key, list);
      }
      this.anagrams.set(length, index);
    }
    return this.anagrams.get(length)!.get(signature(letters)) ?? [];
  }

  withLetter(length: number, letter: string): Set<string> {
    if (!this.letters.has(length)) {
      const index = new Map<string, Set<string>>();
      for (const word of this.byLength.get(length) ?? []) {
        for (const character of new Set(word)) {
          const posting = index.get(character) ?? new Set<string>();
          posting.add(word);
          index.set(character, posting);
        }
      }
      this.letters.set(length, index);
    }
    return this.letters.get(length)!.get(letter) ?? new Set();
  }

  atPosition(length: number, position: number, letter: string): Set<string> {
    if (!this.positions.has(length)) {
      const index = new Map<string, Set<string>>();
      for (const word of this.byLength.get(length) ?? []) {
        for (let i = 0; i < length; i++) {
          const key = `${i}:${word[i]}`;
          const posting = index.get(key) ?? new Set<string>();
          posting.add(word);
          index.set(key, posting);
        }
      }
      this.positions.set(length, index);
    }
    return (
      this.positions.get(length)!.get(`${position}:${letter}`) ?? new Set()
    );
  }

  trie(length: number): TrieNode {
    if (!this.tries.has(length)) {
      const root: TrieNode = { children: new Map() };
      for (const word of this.byLength.get(length) ?? []) {
        let node = root;
        for (const letter of word) {
          if (!node.children.has(letter))
            node.children.set(letter, { children: new Map() });
          node = node.children.get(letter)!;
        }
        node.word = word;
      }
      this.tries.set(length, root);
    }
    return this.tries.get(length)!;
  }
}
