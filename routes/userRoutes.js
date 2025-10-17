const express = require('express')
const router = express.Router()

const {register, login, fetchUsers} = require('../controllers/userController')
const auth = require('../middleware/auth')


router.post('/register', register);
router.post('/login', login);
router.get('/users', auth.verifyToken, fetchUsers);

router.get("/token-info", auth.verifyToken, (req, res) => {
  res.status(200).json({
    message: "Token verified successfully",
    userInfo: req.user, 
  });
});


module.exports = router