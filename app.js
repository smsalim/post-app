const express = require('express')
const app = express()
const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const path = require('path')
const userModel = require('./models/user')
const postModel = require('./models/post')
const cookieParser = require('cookie-parser')
const upload = require('./utils/multer')

app.set('view engine', 'ejs')
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(cookieParser())
app.use(express.static(path.join(__dirname, 'public')))

app.get('/', (req, res) => {
  res.render('index')
})

app.get('/login', (req, res) => {
  res.render('login')
})

app.post('/login', async (req, res) => {
    let { email, password } = req.body;
    let user = await userModel.findOne({email})
    if (!user) {
        return res.redirect('/')
    }
    bcrypt.compare(password, user.password, (err, result) => {
      if (result) {
        let token = jwt.sign({email:email, userid:user._id}, 'secretkey')
        res.cookie('token', token)
        res.redirect('/profile')
      }
      else res.redirect('/login')
      })
})

app.post('/register', async (req, res) => {
    let { name, username, password, email, age } = req.body
    let user = await userModel.findOne({email})
    if (user) {
        return res.status(400).send('User already exists')
    }
    bcrypt.genSalt(10, (err, salt) => {
        bcrypt.hash(password, salt, async (err, hash) => {
            let user = await userModel.create({ name, username, password: hash, email, age })
            let token = jwt.sign({email:email, userid:user._id}, 'secretkey')
            res.cookie('token', token)
            res.redirect('/profile')
        })
    })
})

isLoggedIn = (req, res, next) => {
  const token = req.cookies.token
  if (token === '') {
    res.redirect('/login')
  } else {
    let data = jwt.verify(token, 'secretkey')
    req.user = data
    next()
  }
}

app.get('/profile', isLoggedIn, async (req, res) => {
  let user = await userModel.findOne({email: req.user.email}).populate('posts')
  res.render('profile', {user})
})

app.get('/profile/upload', isLoggedIn, async (req, res) => {
  let user = await userModel.findOne({email: req.user.email})
  res.render('upload', {user})
})

app.post('/upload', isLoggedIn, upload.single('image'), async (req, res) => {
  let user = await userModel.findOne({email: req.user.email})
  user.profilepic = req.file.filename
  await user.save()
  res.redirect('/profile')
})

app.get('/like/:id', isLoggedIn, async (req, res) => {
  let post = await postModel.findOne({_id: req.params.id}).populate('user')
  if (post.likes.indexOf(req.user.userid) === -1) {
    post.likes.push(req.user.userid)
  } else {
    post.likes.splice(post.likes.indexOf(req.user.userid), 1)
  }
  await post.save()
  res.redirect('/profile')
})

app.get('/edit/:id', isLoggedIn, async (req, res) => {
  let post = await postModel.findOne({_id: req.params.id}).populate('user')
  res.render('edit', {post, name: req.user.name})
})

app.post('/update/:id', isLoggedIn, async (req, res) => {
  let post = await postModel.findOneAndUpdate({_id: req.params.id}, {content: req.body.content})
  res.redirect('/profile')
})

app.post('/post', isLoggedIn, async (req, res) => {
  let user = await userModel.findOne({email: req.user.email})
  const {content} = req.body
  let post = await postModel.create({
    user: user._id,
    content
  })
  user.posts.push(post._id)
  await user.save()
  res.redirect('/profile')
})

app.get('/logout', (req, res) => {
  res.cookie('token', '')
  res.redirect('/login')
})


app.listen(3000, () => {
  console.log('Server is running on http://localhost:3000')
})