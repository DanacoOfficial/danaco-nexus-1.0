// Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official
// The time from the change in the second client (second-client-change.js) to the message on the screen of the phone.
const elapsed = Date.now() - Number(output.changedAt);
console.log('latency-ms ' + elapsed);
if (elapsed >= 2000)
  throw new Error('the change reached the phone after ' + elapsed + ' ms (budget 2000 ms)');
