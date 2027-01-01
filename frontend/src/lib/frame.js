// The home page's only requestAnimationFrame loop. It runs when something asks for a frame,
// and goes on only while a job returns true, so a page that stands still costs nothing.
const jobs = new Set();
let waiting = 0;

function run(time) {
  waiting = 0;
  let more = false;
  for (const job of jobs) more = job(time) || more;
  if (more) requestFrame();
}

export function requestFrame() {
  if (!waiting) waiting = requestAnimationFrame(run);
}

export function addFrameJob(job) {
  jobs.add(job);
  requestFrame();
  return () => jobs.delete(job);
}
