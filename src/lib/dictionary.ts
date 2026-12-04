export interface TrieNode {
  children: Map<string, TrieNode>;
  word?: string;
}

export const signature = (word: string) => [...word].sort().join("");

export class Dictionary {
  readonly byLength = new Map<number, string[]>();
  private letters = new Map<number, Map<string, Set<string>>>();
  private positions = new Map<number, Map<number, Map<string, Set<string>>>>();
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
    if (!/^[a-z]$/.test(letter)) return new Set();
    if (!this.letters.has(length)) {
      this.letters.set(length, new Map());
    }
    const index = this.letters.get(length)!;
    if (!index.has(letter)) {
      index.set(
        letter,
        new Set(
          (this.byLength.get(length) ?? []).filter((word) =>
            word.includes(letter),
          ),
        ),
      );
    }
    return index.get(letter)!;
  }

  atPosition(length: number, position: number, letter: string): Set<string> {
    if (
      !Number.isInteger(position) ||
      position < 0 ||
      position >= length ||
      !/^[a-z]$/.test(letter)
    )
      return new Set();
    if (!this.positions.has(length)) {
      this.positions.set(length, new Map());
    }
    const columns = this.positions.get(length)!;
    if (!columns.has(position)) {
      // A prefix or suffix query needs only its requested columns.
      const index = new Map<string, Set<string>>();
      for (const word of this.byLength.get(length) ?? []) {
        const character = word[position];
        const posting = index.get(character) ?? new Set<string>();
        posting.add(word);
        index.set(character, posting);
      }
      columns.set(position, index);
    }
    return columns.get(position)!.get(letter) ?? new Set();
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
