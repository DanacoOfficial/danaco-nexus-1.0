// Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official
// Hermes lacks Symbol.species; openpgp.js needs this concat.
export function keepPacketListOnConcat(PacketList: new () => unknown[]): void {
  if (new PacketList().concat([]) instanceof PacketList) return;
  Object.defineProperty(PacketList.prototype, 'concat', {
    configurable: true,
    writable: true,
    value: function concat(this: unknown[], ...items: unknown[]): unknown[] {
      const joined = new PacketList();
      joined.push(...this);
      for (const item of items) {
        if (Array.isArray(item)) joined.push(...(item as unknown[]));
        else joined.push(item);
      }
      return joined;
    },
  });
}
