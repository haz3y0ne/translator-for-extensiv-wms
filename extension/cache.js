// Dedicated worker owned by the engine document. Only reviewed keys enter here.
const memory = new Map(), pending = new Map();
let stored = new Map(), epoch = 0, terms, approved, contexts;
const limit = 400;
function put(map, key, value) {
  map.delete(key);
  map.set(key, value);
  if (map.size > limit) map.delete(map.keys().next().value);
}
function lookup([key, index], id, slot) {
  const reply = value => postMessage({id, slot, value, size: stored.size});
  const local = contexts[index]?.terms;
  if (local && Object.hasOwn(local, key)) return reply(local[key]);
  if (Object.hasOwn(terms, key)) return reply(terms[key]);
  if (!approved.has(key)) return reply(null);
  if (memory.has(key)) return reply(memory.get(key));
  if (stored.has(key)) {
    put(memory, key, stored.get(key));
    return reply(memory.get(key));
  }
  if (pending.has(key)) return pending.get(key).push(reply);
  pending.set(key, [reply]);
  postMessage({native:key, epoch});
}
onmessage = ({data:m}) => {
  if (m.config) {
    ({terms, contexts} = m.config);
    approved = new Set(m.config.approved);
    stored = new Map(m.entries.filter(([key]) => approved.has(key)).slice(-limit));
  } else if (m.clear) {
    epoch++;
    memory.clear();
    stored.clear();
    for (const replies of pending.values()) for (const reply of replies) reply(null);
    pending.clear();
    postMessage({id:m.id, cleared:true, size:0});
  } else if (m.items) {
    m.items.forEach((item, i) => lookup(item, m.id, i));
  } else if (m.epoch === epoch && pending.has(m.key)) {
    if (m.value) {
      put(memory, m.key, m.value);
      put(stored, m.key, m.value);
      postMessage({entries:[...stored]});
    }
    for (const reply of pending.get(m.key)) reply(m.value);
    pending.delete(m.key);
  }
};
