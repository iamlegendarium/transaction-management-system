const jwt = require('jsonwebtoken')
const secret = process.env.SECRET

module.exports = {
    generateToken: (userId, email, username) => {
        const payload = {
            userId,
            email,
            username
        };
        return jwt.sign(payload, secret, {expiresIn:'1h'})
    },

    verifyToken: (req,res,next) => {
        const token = req.headers.authorization?.split(" ")[1] || req.query.token || req.params.token;
        if(!token){
            console.log('Verification token is missing');
            return res.status(400).json({message: 'Verification token is missing'})
        }

        try {
            const decoded = jwt.verify(token, secret)
            req.user = decoded;
            next();
        } catch (error) {
            console.log('error');
            
        }
    }
}