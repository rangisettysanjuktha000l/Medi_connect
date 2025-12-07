const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Order = require('../models/Order'); // Ensure Order model exists or handle safely
// const Prescription = require('../models/Prescription'); // Assuming you have this
const { authMiddleware, authorize } = require('../middleware/auth');

// Middleware to ensure admin access
router.use(authMiddleware, authorize('admin'));

// Get all users (Structured)
router.get('/users', async (req, res) => {
    try {
        const patients = await User.find({ role: 'patient' }).select('-password');
        const pharmacists = await User.find({ role: 'pharmacist' }).select('-password');
        const doctors = await Doctor.find().select('-passwordHash');

        res.json({
            patients,
            pharmacists,
            doctors
        });
    } catch (error) {
        console.error('Error fetching users:', error);
        res.status(500).json({ message: 'Error fetching users' });
    }
});

// Delete user (Handle both User and Doctor collections)
router.delete('/users/:id', async (req, res) => {
    try {
        const id = req.params.id;
        // Try deleting from User first
        let deleted = await User.findByIdAndDelete(id);

        if (!deleted) {
            // Try deleting from Doctor
            deleted = await Doctor.findByIdAndDelete(id);
        }

        if (!deleted) {
            return res.status(404).json({ message: 'User not found' });
        }

        res.json({ message: 'User deleted successfully' });
    } catch (error) {
        console.error('Error deleting user:', error);
        res.status(500).json({ message: 'Error deleting user' });
    }
});

// Get pending doctor approvals
router.get('/doctors/pending', async (req, res) => {
    try {
        const doctors = await Doctor.find({ status: 'pending' }).select('-passwordHash');
        res.json(doctors);
    } catch (error) {
        console.error('Error fetching pending doctors:', error);
        res.status(500).json({ message: 'Error fetching pending doctors' });
    }
});

// Approve/Reject doctor
router.put('/doctors/:id/approve', async (req, res) => {
    try {
        const { status } = req.body; // 'active', 'rejected'

        if (!['active', 'rejected'].includes(status)) {
            return res.status(400).json({ message: 'Invalid status' });
        }

        const doctor = await Doctor.findByIdAndUpdate(
            req.params.id,
            { status },
            { new: true }
        ).select('-passwordHash');

        if (!doctor) {
            return res.status(404).json({ message: 'Doctor not found' });
        }

        res.json({ message: `Doctor ${status}`, doctor });
    } catch (error) {
        console.error('Error updating doctor status:', error);
        res.status(500).json({ message: 'Error updating doctor status' });
    }
});

// Analytics - Dashboard Stats
router.get('/analytics', async (req, res) => {
    try {
        const totalPatients = await User.countDocuments({ role: 'patient' });
        const totalPharmacists = await User.countDocuments({ role: 'pharmacist' });
        const totalDoctors = await Doctor.countDocuments();

        // Handle Orders safely if model might not exist or be empty
        let totalOrders = 0;
        let totalRevenue = 0;

        try {
            totalOrders = await Order.countDocuments();
            const orders = await Order.find({ paymentStatus: 'paid' });
            totalRevenue = orders.reduce((acc, order) => acc + (order.totalAmount || 0), 0);
        } catch (err) {
            console.log('Order analytics skipped (model issues likely)');
        }

        res.json({
            users: {
                patients: totalPatients,
                doctors: totalDoctors,
                pharmacists: totalPharmacists
            },
            orders: {
                total: totalOrders,
                revenue: totalRevenue
            },
            totalUsers: totalPatients + totalDoctors + totalPharmacists,
            totalRevenue // Add explicit totalRevenue field for easier frontend access
            // Note: totalOrders is already in orders.total
        });
    } catch (error) {
        console.error('Error fetching analytics:', error);
        res.status(500).json({ message: 'Error fetching analytics' });
    }
});

module.exports = router;
