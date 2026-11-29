import { Router } from 'express';
import { submitComplaint, getComplaints, getMyComplaints, updateComplaintStatus, deleteComplaint } from '../controllers/complaint.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { uploadMiddleware } from '../middlewares/upload.middleware';

const router = Router();

// Warga: Submit Complaint, Get My Complaints & Delete
// Menggunakan authenticate fleksibel agar akun baru yang belum tersinkron role-nya tetap sukses menyimpan ke DB
router.post('/', authenticate, uploadMiddleware.single('file'), submitComplaint);
router.get('/my', authenticate, getMyComplaints);
router.delete('/:id', authenticate, deleteComplaint);

// RT: Get All Complaints & Update Status
router.get('/', authenticate, getComplaints);
router.patch('/:id/status', authenticate, updateComplaintStatus);

export default router;
