const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');

const generateToken = (userId) => {
    return jwt.sign(
        { userId },
        process.env.JWT_SECRET || 'default_secret_change_in_production',
        { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );
};

// ---------------------- Register Function ----------------------
const register = async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const { firstName, lastName, email, phone, id_number, username, password, role } = req.body;

        const existingUser = await User.findOne({ $or: [{ email }, { username }] });
        if (existingUser) {
            return res.status(400).json({
                success: false,
                message: 'User with this email or username already exists'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = new User({
            firstName,
            lastName,
            email,
            phone,
            id_number,
            username,
            password: hashedPassword,
            role
        });

        await user.save();

        const token = generateToken(user._id);
        const userResponse = user.toObject();
        delete userResponse.password;

        res.status(201).json({
            success: true,
            message: 'User registered successfully',
            data: { user: userResponse, token }
        });
    } catch (error) {
        console.error('User registration error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error during user registration'
        });
    }
};

// ---------------------- Login Function ----------------------
const login = async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const { username, password } = req.body;

        const user = await User.findOne({ username });
        if (!user) {
            return res.status(400).json({
                success: false,
                message: 'Invalid username or password'
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({
                success: false,
                message: 'Invalid username or password'
            });
        }

        const token = generateToken(user._id);
        const userResponse = user.toObject();
        delete userResponse.password;

        res.status(200).json({
            success: true,
            message: 'Login successful',
            data: { user: userResponse, token }
        });
    } catch (error) {
        console.error('User login error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error during user login'
        });
    }
};

// ---------------------- Admin Login Function ----------------------
const adminLogin = async (req, res) => {
    try {
        const { username, password, role } = req.body;

        const user = await User.findOne({ username, role });
        if (!user) {
            return res.status(400).json({
                success: false,
                message: 'Invalid username or role'
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({
                success: false,
                message: 'Incorrect password'
            });
        }

        const token = generateToken(user._id);
        const userResponse = user.toObject();
        delete userResponse.password;

        res.status(200).json({
            success: true,
            message: 'Admin login successful',
            data: { user: userResponse, token }
        });
    } catch (error) {
        console.error('Admin login error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error during admin login'
        });
    }
};

// ---------------------- Register Tenant Function ----------------------
const registerTenant = async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const { firstName, lastName, email, phone, id_number, username, password } = req.body;

        const existingUser = await User.findOne({ $or: [{ email }, { username }] });
        if (existingUser) {
            return res.status(400).json({
                success: false,
                message: 'Tenant with this email or username already exists'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const tenant = new User({
            firstName,
            lastName,
            email,
            phone,
            id_number,
            username,
            password: hashedPassword,
            role: 'tenant'
        });

        await tenant.save();

        const token = generateToken(tenant._id);
        const tenantResponse = tenant.toObject();
        delete tenantResponse.password;

        res.status(201).json({
            success: true,
            message: 'Tenant registered successfully',
            data: { user: tenantResponse, token }
        });
    } catch (error) {
        console.error('Tenant registration error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error during tenant registration'
        });
    }
};

// ---------------------- Export All ----------------------
module.exports = {
    register,
    login,
    adminLogin,
    registerTenant
};
