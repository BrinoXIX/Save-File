export default function handler(_req, res) {
  return res.status(410).json({error:"This section has been retired."});
}
