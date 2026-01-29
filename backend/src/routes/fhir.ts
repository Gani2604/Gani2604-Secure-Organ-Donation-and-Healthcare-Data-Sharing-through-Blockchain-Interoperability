import express from 'express';
const router = express.Router();

// FHIR interoperability endpoints
router.get('/', (req, res) => {
  res.json({ message: 'FHIR interoperability endpoints - Coming soon' });
});

export default router;