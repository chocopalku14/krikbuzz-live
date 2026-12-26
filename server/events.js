let impl = () => {};
module.exports = {
  set: (fn) => { impl = fn; },
  emit: (matchId, payload) => impl(matchId, payload),
};