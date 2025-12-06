// covid19Cases
const express = require('express')
const app = express()
app.use(express.json())

const jwt = require('jsonwebtoken')
const bcrypt = require('bcrypt')

const {open} = require('sqlite')
const sqlite3 = require('sqlite3')

const secretKey = 'SECRET_KEY'

const path = require('path')
const dbPath = path.join(__dirname, 'covid19IndiaPortal.db') // change dbPath

let db
const initializeDBAndServer = async () => {
  try {
    db = await open({
      filename: dbPath,
      driver: sqlite3.Database,
    })
    // console.log(db)
    app.listen(3000, () =>
      console.log('covidData Server Running at http://localhost:3000/'),
    )
  } catch (e) {
    console.log(`DB error: ${e.message}`)
    process.exit(1)
  }
}
initializeDBAndServer()

// camelCase from snake_case, function
const formatStateObj = state_obj => ({
  stateId: state_obj.state_id,
  population: state_obj.population,
  stateName: state_obj.state_name,
})

const formatDistrictObj = district_obj => ({
  districtId: district_obj.district_id,
  districtName: district_obj.district_name,
  stateId: district_obj.state_id,
  cases: district_obj.cases,
  cured: district_obj.cured,
  active: district_obj.active,
  deaths: district_obj.deaths,
})
// 1. login
app.post('/login/', async (req, res) => {
  const {username, password} = req.body
  const defaultUserQuery = `select * from user where username = '${username}';`
  const defaultUser = await db.get(defaultUserQuery)
  if (defaultUser === undefined) {
    res.status(400)
    res.send('Invalid user')
  } else {
    const isPasswordMatched = await bcrypt.compare(
      password,
      defaultUser.password,
    )
    // console.log(defaultUser.password, password, isPasswordMatched)
    if (!isPasswordMatched) {
      res.status(400)
      res.send('Invalid password')
    } else {
      const jwtToken = jwt.sign({username}, secretKey)
      res.send({jwtToken})
    }
  }

  // let check = 'loginPage'
  // console.log(check)
})

function authenticate(req, res, nextFunc) {
  const authHeader = req.headers.authorization
  // console.log(authHeader)
  let jwtToken
  if (authHeader !== undefined) {
    jwtToken = authHeader.split(' ')[1]
  }
  // console.log(jwtToken)

  if (jwtToken !== undefined) {
    jwt.verify(jwtToken, secretKey, (err, payLoad) => {
      if (err) {
        res.status(401)
        res.send('Invalid JWT Token')
      } else {
        req.username = payLoad.username
        nextFunc()
      }
    })
  } else {
    res.status(401)
    res.send('Invalid JWT Token')
  }
}

// app.use(authenticate)

//1. Returns a list of all states in the state table
app.get('/states/', authenticate, async (request, response) => {
  const getMovieNamesQuery = `SELECT * FROM state`
  const dbResponse = await db.all(getMovieNamesQuery)
  response.send(dbResponse.map(state_obj => formatStateObj(state_obj)))
  console.log(dbResponse.length)
})

// 2. Returns a state based on the state ID
app.get('/states/:stateId/', authenticate, async (request, response) => {
  const {stateId} = request.params
  const retrieveStateQuery = `
    SELECT
      *
    FROM
      state
    WHERE
      state_id = '${stateId}';`
  const dbResponse = await db.get(retrieveStateQuery)
  console.log(dbResponse)
  response.send(dbResponse ? formatStateObj(dbResponse) : {data: null})
})

//3. add a district in the district table, API
app.post('/districts/', authenticate, async (request, response) => {
  districtDetails = request.body
  const {districtName, stateId, cases, cured, active, deaths} = districtDetails
  const addDistrictQuery = `INSERT INTO district 
    (district_name, state_id, cases, cured, active, deaths)
    VALUES('${districtName}', ${stateId}, ${cases}, ${cured}, ${active}, ${deaths})`
  const dbResponse = await db.run(addDistrictQuery)
  console.log(dbResponse.lastID)
  response.send('District Successfully Added')
})

// 4. Returns a district based on the district ID
app.get('/districts/:districtId/', authenticate, async (request, response) => {
  const {districtId} = request.params
  const retrieveDistrictQuery = `
    SELECT
      *
    FROM
      district
    WHERE
      district_id = '${districtId}';`
  const dbResponse = await db.get(retrieveDistrictQuery)
  console.log(dbResponse)
  response.send(dbResponse ? formatDistrictObj(dbResponse) : {data: null})
})

// 5. Deletes a district  based on the district  ID, API
app.delete(
  '/districts/:districtId/',
  authenticate,
  async (request, response) => {
    const {districtId} = request.params
    const deleteDistrictQuery = `DELETE FROM District WHERE District_id = '${districtId}';`
    const dbResponse = await db.run(deleteDistrictQuery)
    console.log(dbResponse.changes)
    response.send('District Removed')
  },
)

// 6. Updates district  based on the district  ID
app.put('/districts/:districtId', authenticate, async (request, response) => {
  const {districtId} = request.params
  const districtDetails = request.body
  const {districtName, stateId, cases, cured, active, deaths} = districtDetails
  const updateDistrictQuery = `
    UPDATE district
    SET 
      district_name = '${districtName}',
      state_id = ${stateId},
      cases = ${cases},
      cured = ${cured},
      active = ${active},
      deaths = ${deaths}
    WHERE
      district_id = ${districtId};`
  const dbResponse = await db.run(updateDistrictQuery)
  console.log(dbResponse.changes)
  response.send('District Details Updated')
})

// 7. return stats of a state b/o state ID, API
app.get('/states/:stateId/stats', authenticate, async (request, response) => {
  const {stateId} = request.params
  const getStateStatsQuery = `
    SELECT
      sum(cases) AS totalCases,
      sum(cured) AS totalCured,
      sum(active) AS totalActive,
      sum(deaths) AS totalDeaths
    FROM
      district
    where
      state_id = ${stateId};`
  const dbResponse = await db.get(getStateStatsQuery)
  console.log(dbResponse)
  response.send(dbResponse)
})

// 8. Returns state name of a district
app.get(
  '/districts/:districtId/details/',
  authenticate,
  async (request, response) => {
    const {districtId} = request.params
    const query = `
    SELECT
    *
    from
    district left natural join state
    WHERE district.district_id = ${districtId}`
    // const stateId = `SELECT state_id FROM district WHERE district_id = ${districtId}`
    // const getStateNameQuery = `SELECT state_name FROM state WHERE state_id = (${stateId})`
    const dbResponse = await db.get(query)
    response.send({stateName: dbResponse.state_name})
    // console.log(dbResponse)
  },
)

//
module.exports = app
