const ResumeModel = require('../Models/resume');
const multer = require("multer");
const pdfParse = require("pdf-parse");
const path = require("path");
const { CohereClient } = require("cohere-ai");
// const OpenAI = require("openai");


// const openai = new OpenAI({
//   apiKey: process.env.OPENAI_API_KEY
// });
const cohere = new CohereClient({
    token: process.env.COHERE_API_KEY
});



exports.addResume = async (req, res) => {
    try {
        const { job_desc, user } = req.body;
        // console.log(req.file);
        
        const pdfBuffer = req.file.buffer || null;
        const pdfPath = req.file.path;
        const fs = require("fs");
        const dataBuffer = fs.readFileSync(pdfPath);
        const pdfData = await pdfParse(dataBuffer);
        console.log(pdfData)

        const prompt = `
            You are a resume screening assistant.
            Compare the following resume text with the provided Job Description (JD) and give a match score (0-100) and feedback.

            Resume:
            ${pdfData.text}

            Job Description:
            ${job_desc}

            Return the score and a brief explanation in this format:
            Score: XX
            Reason: ...

            `
            ;


        const response = await cohere.chat({
        // Change "command-r-plus" to the specific latest version
           model: "command-r-plus-08-2024", 
           message: prompt,
           max_tokens: 150,
           temperature: 0.3,
        });
        // const response = await cohere.chat({
        //     model: "command",
        //     message: prompt,
        //     max_tokens: 100,
        //     temperature: 0.7,
        // });
        // let result= response.message.content[0].text;

        // 2. Add safety checks before accessing properties


        // 
        let result = response.text || 
             (response.message && response.message.content && response.message.content[0].text) || 
             "";

if (!result) throw new Error("AI failed to return a valid response.");

        console.log("AI Response:", result);



        // const completion = await openai.chat.completions.create({
        //     model: "gpt-4o-mini",
        //     messages: [
        //       { role: "user", content: "Hello!" }
        //     ]
        // });

        // console.log(completion.choices[0].message.content);
        // const result = completion.choices[0].message.content;



        // let result = response.generations[0].text;
        // console.log(result)
        const nameMatch = result.match(/Name:\s*(.*)/i);
        const candidateName = nameMatch ? nameMatch[1].trim() : "Unknown Candidate";
        const match = result.match(/Score:\s*(\d+)/);
        const score = match ? parseInt(match[1], 10) : null;
        const reasonMatch = result.match(/Reason:\s*([\s\S]*)/);
        const reason = reasonMatch ? reasonMatch[1].trim() : null;

        // console.log(score);
        // console.log(reason);
        const newResume = new ResumeModel({
            user,
            candidate_name: candidateName,
            resume_name: req.file.originalname,
            job_desc,
            score,
            feedback: reason
        })


        await newResume.save();

        fs.unlinkSync(pdfPath); // remove temp file

        res.status(200).json({ message: "Your analysis are ready", data: newResume });



    } catch (err) {
        console.log(err);
        res.status(500).json({ error: 'Server error', message: err.message });
    }
}



// exports.getAllResumesForUser = async (req, res) => {
//     try {
//         const { user } = req.params;
//         let resumes = (await ResumeModel.find({ user: user})).sorted({ createdAt: -1});
//         return res.status(200).json({ message: "your previous history", resumes: resumes})


//     } catch (err) {
//         console.error(err);
//         return res.status(500).json({ error: 'Server error', message: err.message });
//     }
// }
exports.getAllResumesForUser = async (req, res) => {
    try {
        const { user } = req.params;
        
        // Correct Mongoose way: chain .sort() BEFORE the query finishes
        const resumes = await ResumeModel.find({ user: user }).sort({ createdAt: -1 });

        return res.status(200).json({ 
            message: "your previous history", 
            resumes: resumes 
        });

    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: 'Server error', message: err.message });
    }
}

// exports.getResumeForAdmin = async (req, res) => {
//     try {
//         let resumes = (await ResumeModel.find({})).sort({ createdAt: -1}).populate('user');
//         return res.status(200).json({ message: "Fetched all History", resumes: resumes})

//     } catch (err) {
//         console.error(err);
//         return res.status(500).json({ error: 'Server error', message: err.message });
//     }
// }
exports.getResumeForAdmin = async (req, res) => {
    try {
        // Chain .sort() and .populate() to the query
        const resumes = await ResumeModel.find({})
            .sort({ createdAt: -1 })
            .populate('user');
            
        return res.status(200).json({ message: "Fetched all History", resumes: resumes });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: 'Server error', message: err.message });
    }
}