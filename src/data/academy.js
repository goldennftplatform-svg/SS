export const ACADEMY_MODULES = [
  { id:'equipment', title:'Equipment', desc:'Scoopers, rakes, bags, gloves, containers, and care.', lessons:[
    { id:'eq1', title:'Tools of the trade', intro:'The right tool makes cleanup faster and cleaner.', example:'Use a scooper for pickup, rake for grass, and lined container for transport.', practical:'Inspect tools before a route and clean them after.', quiz:{ q:'Which tool helps most in tall grass?', options:['Scooper only','Rake and scooper together','Gloves only'], answer:1 }, scenario:'You arrive at a yard with leaves over piles. What first?', scenarioOptions:['Rake lightly to reveal, then scoop','Ignore leaves','Dump water everywhere'], scenarioAnswer:0 }
  ]},
  { id:'techniques', title:'Scoop Techniques', desc:'Inspection, landscaping care, thorough cleanup.', lessons:[
    { id:'t1', title:'Leave no trace', intro:'A clean yard should look cared for, not just cleared.', example:'Walk a simple pattern and scan edges/fence lines.', practical:'Do a final pass before leaving.', quiz:{ q:'Best final step?', options:['Run out quickly','Do a visual final pass','Leave bag open'], answer:1 }, scenario:'You scooped visible piles but missed a corner.', scenarioOptions:['Mark complete','Recheck corners and scoop','Blame the dog'], scenarioAnswer:1 }
  ]},
  { id:'inspection', title:'Yard Inspection', desc:'Access, hazards, unusual conditions, respect property.', lessons:[
    { id:'i1', title:'Read the yard', intro:'Inspection prevents misses and accidents.', example:'Check gates, toys, holes, and pet areas.', practical:'Note hazards and respect property boundaries.', quiz:{ q:'A gate is open. You should:', options:['Ignore it','Secure it safely if appropriate and note it','Leave it wider'], answer:1 }, scenario:'You spot broken glass near play area.', scenarioOptions:['Scoop around blindly','Avoid hazard, mark area, report safely','Hide it'], scenarioAnswer:1 }
  ]},
  { id:'sanitation', title:'Sanitation & Safety', desc:'Hygiene, bag handling, contamination, knowing when to ask.', lessons:[
    { id:'s1', title:'Clean hands, clean process', intro:'Sanitation protects you, pets, and customers.', example:'Tie bags securely and avoid cross-contamination.', practical:'Wash/sanitize hands after handling waste and tools.', quiz:{ q:'After bagging waste, you should:', options:['Touch your face','Sanitize hands/equipment','Store open bag in cab'], answer:1 }, scenario:'A container leaks.', scenarioOptions:['Keep using it','Replace/secure container and clean safely','Ignore it'], scenarioAnswer:1 }
  ]},
  { id:'route', title:'Route Planning', desc:'Grouping jobs, backtracking, time estimates, priorities.', lessons:[
    { id:'r1', title:'Smart route, calm day', intro:'Good planning saves time and fuel.', example:'Group nearby stops and handle time-sensitive jobs first.', practical:'Build buffer time for surprises.', quiz:{ q:'Best way to reduce backtracking?', options:['Random order','Group nearby jobs','Drive twice'], answer:1 }, scenario:'Two jobs are close; one is urgent.', scenarioOptions:['Do far job first','Plan nearby route but prioritize urgent window','Skip urgent'], scenarioAnswer:1 }
  ]},
  { id:'professional', title:'Professional Standards', desc:'Reliability, communication, property awareness, quality.', lessons:[
    { id:'p1', title:'Be the Scūphr they trust', intro:'Professionalism turns one job into repeat business.', example:'Arrive prepared, communicate clearly, leave property respected.', practical:'Consistency matters more than hype.', quiz:{ q:'A customer asks a question you cannot answer.', options:['Guess','Be honest and follow up appropriately','Ignore'], answer:1 }, scenario:'You finish early but see one missed spot.', scenarioOptions:['Leave anyway','Fix it and finish clean','Hide it'], scenarioAnswer:1 }
  ]},
  { id:'business', title:'Business Fundamentals', desc:'Pricing concepts, revenue/expenses, time, retention.', lessons:[
    { id:'b1', title:'Know your numbers', intro:'A good job also needs sustainable math.', example:'Track time, supplies, travel, and customer value.', practical:'Revenue minus expenses shows whether work is sustainable.', quiz:{ q:'Revenue minus expenses equals:', options:['Profit/loss','Reputation','Fuel'], answer:0 }, scenario:'A job takes twice as long due to travel.', scenarioOptions:['Ignore costs','Account for time/cost in planning','Quit tracking'], scenarioAnswer:1 }
  ]},
]
