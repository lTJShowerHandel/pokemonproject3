// Blane Santilli IS 403 Section 4
// This is an index file for a project that accesses a pokemon database but includes info about user
//security/group level as well as ability to modify records and page depending on that level if logged in

//this is for debugging purposes
console.time('Server Startup Time')
console.log("\nThe server has started up and the timer is counting...")

//this lets the .env file actually talk back and forth with the node
require('dotenv').config();
console.log("\nThe .env file has been injected into processes")

const express = require('express');
const session = require('express-session');


const path = require('path');
console.log('\nexpress required DONE')

const app = express();
const PORT = 3000;

console.log('\nport set to 3000 DONE')

// this is where we tell the the server to look in the views sub folder for the ejs files
app.set("view engine", "ejs");

//this is to use expressLayouts also known as express-ejs-layouts YOU NEED THESE THREE LINES
//also must go below the app.set('view engine.....) line of code
const expressLayouts = require('express-ejs-layouts');
app.use(expressLayouts);
app.set('layout', 'layout');

//package everything in the body attribute 
app.use(express.urlencoded({extended: true}));

console.log('\nview engine set for ejs DONE \n\nurlencoded for express set to true DONE')


// this is where it uses knex to talk to the database

const knex = require("knex")({
    client: "pg",
    connection: {
        host : process.env.DB_HOST || "localhost",
        user : process.env.DB_USER || "postgres",
        password : process.env.DB_PASSWORD || "12345",
        database : process.env.DB_NAME || "assignment3",
        port : process.env.DB_PORT || 5432  // PostgreSQL 16 typically uses port 5434
    }
});

//################## This is the middleware 

//now we create the middleware params so session matters
app.use(
    session(
        {
            secret: process.env.SESSION_SECRET || 'fallback-secret-key',
            resave: false,
            saveUninitialized: false,
        }
    )
);

//now we set this middleware authentiction to be global so every request must be authenticated
app.use((req, res, next) => {
        //this skips the initial auth for the login or root  routes
    if(req.path === '/' || req.path === '/login' || req.path === '/logout'
        || req.path === '/searchPokemon' || req.path === '/index')
    {
        //continue with the request path
        return next();
    }


    //check if the user is logged in for all other routes
    if (req.session.isLoggedIn){
        //no return because nothing below it
        next(); //so this means if they're logged in- keep going thru the routes
    }
    else{
        res.render('login', { error_message: "Please log in to access this page" });
    }
});

//######################### end middleware

//more debugging
console.log('\nknex connected with pg admin DONE')


// ################################# ROUTES BEGIN BELOW 

//need the index get route
app.get('/index', (req,res) => {
  res.render('/index');
});


//the below code will show the whole table inside the index.ejs file and set that to the root of the site directory
app.get("/", (req, res) => {
            knex.select().from("pokemon").orderBy("description").then(pokemon => {
                res.render("index", {pokemon: pokemon});
    }).catch(err => {
        console.log(err);
        pokemon: [],
        res.status(500).json({err});
    });
});

// takes users to the login page if it's ever called
app.get('/login', (req, res) => {
    res.render('login', { error_message: null });
});

// this actually makes login work so that we can check if someone is in the database
app.post('/login', (req, res) => {
    let sName = req.body.username;
    let sPassword = req.body.password;
    

    //now we check the database using select statements to see if the username and password exist
    knex.select('username', 'password', 'role').from('users').where('username', sName).andWhere('password', 
        sPassword).then(users => {
        //this then spits out the query results and we use an if statement to see
        // if what we found matches the inputs on the form variables
        if (users.length > 0) {
            //this means the query worked and returned SOMETHING THAT MATCHES
            req.session.isLoggedIn = true;
            req.session.username = sName;
            //this is where we get the user role or security level
            req.session.role = users[0].role; 
            currentUserRole = req.session.role;
            res.redirect('/displayUsers');
        } else {
            //no matching user found
            res.render('login', {error_message: 'Invalid login'});
        }
    }).catch(err => {
        console.error("Login errors:", err);
        res.render('login', {error_message: 'Invalid login'});
    });
});


//this one should filter by the user input and GRABS data from the client and POSTS it to the server to run with that
app.post("/searchPokemon", (req, res) => {

    //get the user input first
        const pokemonUserInput = req.body.pokemonName;

        // so then here it uses the knex module to talk to the database and use a select statement and select the two columns we want
        // from my assignment3 table where the user input is compared to the description column and if it works then it is displayed
            knex.select("description", "base_total").from('pokemon').where("description", pokemonUserInput).then(pokemon => {
                res.render("searchPokemon", {pokemon: pokemon});
            }).catch(err => {
                console.log(err);
                res.status(500).json({err});
            });
        });


// the initial route for the addUser page with form
app.get("/addUser", (req,res) => {
  res.render('addUser');
});

// this route creates the add user route that will create and store the form for a new user/manager and redirect to the landingpage
app.post('/addUser', (req, res) => {
  let username = req.body.username;
  let password = req.body.password;
  //see if this will save the first letter of the body text so that we just get M or U in the DB
  let role = req.body.role[0];

  //this just lets me manually assign the variables
  let newUser = {
    username: username,
    password: password,
    role: role
  }
  //don't forget to create the users table
  knex("users").insert(newUser).then(() => {
    knex.select().from("pokemon").orderBy("description").then(pokemon => {
      //make it so all the pokemon show up after we add a user
    res.render("index", {
      pokemon: pokemon,
      isLoggedIn: req.session.isLoggedIn,
      username: req.session.username,
      success_message: "User added.",
      error_message: null
    });
    }).catch(err => {
      console.error("Add user form submission error:", err);
      res.render("addUser", {
        isLoggedIn: req.session.isLoggedIn,
        username: req.session.username,
        success_message: null,
        error_message: "Failed to create user. Please try again."
      });
    });
  });
});


app.get('/displayUsers', (req, res) => {
  if(req.session.isLoggedIn){
    let currentUserRole = req.session.role
    knex.select().from('users').then(users => {
      console.log(`Successfully retrieved ${users.length} users from database`);
      res.render("displayUsers", {users: users, currentUserRole: currentUserRole});
    }).catch(err => {
      console.error("Database query error:", err.message);
      res.render("displayUsers", {
        users: [],
        error_message: `Database error: ${err.message}. Please check if the 'users' table exists.`
      });
    });
  }
  else 
  {
  res.render("login", { error_message: "" });
  }
});


//route to delete user if you are manager role  NEEDS SOME WORK TO MAKE CURRENT ROLE STICK AS WELL AS REDIRECT TO THE INDEX BETTER
app.post('/deleteUser/:id', (req,res) => {
  if (req.session.role === 'M'){
    let userIdToDel = req.params.id;
    knex('users').where('id', userIdToDel).del().then(() =>{
      //now that we delete a record reload the page BUT WE NEED TO SELECT ALL SO IT DOESN'T BREAK
      knex.select().from('users').then(users => {
      console.log(`Successfully retrieved ${users.length} users from database`);
      res.render("displayUsers", {users: users, currentUserRole: currentUserRole,
        isLoggedIn: req.session.isLoggedIn,
        username: req.session.username,
        role: req.session.role,
        success_message: "User Deleted.",
        error_message: null
      });
    });
    }).catch(err =>{
      console.error("Delete error:", err);
      res.render('displayUsers',{
        isLoggedIn: req.session.isLoggedIn,
        username: req.session.username,
        role: req.session.role,
        success_message: null,
        error_message: "Failed to delete user, check your permissions."
      });
    });
  }
})


//this is the edit user route
// this lets you edit the user by bringing back up the form 
app.get("/editUser/:id", (req, res) => {
    const userId = req.params.id;
    knex("users")
        .where({ id: userId })
        .first()
        .then((user) => {
            if (!user) {
                return res.status(404).render("/displayUsers", {
                    users: [],
                    error_message: "User not found."
                });
            }
            res.render("editUser", { user, error_message: "" });
        })
        .catch((err) => {
            console.error("Error fetching user:", err.message);
            res.status(500).render("/displayUsers", {
                users: [],
                error_message: "Unable to load user for editing."
            });
        });
});

//this actually saves the details of the form inputs
app.post("/editUser/:id", (req, res) => {
    const userId = req.params.id;
    const { username, password, role } = req.body;
    if (!username || !password) {
        return knex("users")
            .where({ id: userId })
            .first()
            .then((user) => {
                if (!user) {
                    return res.status(404).render("/displayUsers", {
                        user: [],
                        error_message: "User not found."
                    });
                }
                res.status(400).render("editUser", {
                    user,
                    error_message: "Username and password are required."
                });
            })
            .catch((err) => {
                console.error("Error fetching user:", err.message);
                res.status(500).render("/displayUsers", {
                    users: [],
                    error_message: "Unable to load user for editing."
                });
            });
    }
    const updatedUser = {
        username,
        password,
        role
    };
    knex("users")
        .where({ id: userId })
        .update(updatedUser)
        .then((rowsUpdated) => {
            if (rowsUpdated === 0) {
                return res.status(404).render("/displayUsers", {
                    user: [],
                    error_message: "User not found."
                });
            }
            res.redirect("/displayUsers");
        })
        .catch((err) => {
            console.error("Error updating user:", err.message);
            knex("users")
                .where({ id: userId })
                .first()
                .then((user) => {
                    if (!user) {
                        return res.status(404).render("/displayUsers", {
                            user: [],
                            error_message: "User not found."
                        });
                    }
                    res.status(500).render("editUser", {
                        user,
                        error_message: "Unable to update user. Please try again."
                    });
                })
                .catch((fetchErr) => {
                    console.error("Error fetching user after update failure:", fetchErr.message);
                    res.status(500).render("/displayUsers", {
                        user: [],
                        error_message: "Unable to update user."
                    });
                });
        });
});



// Logout route
app.get("/logout", (req, res) => {
    // Destroy the session object
    req.session.destroy((err) => {
        if (err) {
            console.log(err);
        }
        res.redirect("/");
    });
});



console.log('\nroutes defined DONE')

app.listen(3000, () => console.log("\nExpress App has started and server is listening!"));
console.timeEnd('Server Startup Time')
