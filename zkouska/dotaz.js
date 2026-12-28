// Schválně děravý příklad pro zkoušku kontroly, nikde se nepoužívá.
export async function najdi(req, res, db) {
  const radky = await db.query(`SELECT * FROM uzivatele WHERE jmeno = '${req.query.jmeno}'`);
  res.json(radky);
}
