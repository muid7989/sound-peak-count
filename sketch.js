let time;
let frameCountBuffer = 0;
let fps = 0;

const CANVAS_W = 960;
const CANVAS_H = 1024;

const GRID_SIZE = 64;

const BUTTON_OFFSET = 0;
const BUTTON_W = GRID_SIZE*3;
const BUTTON_H = GRID_SIZE*2;
const BUTTON_X = GRID_SIZE*1;
const BUTTON_Y = CANVAS_H-GRID_SIZE*2;
const BUTTON_M = GRID_SIZE*0.5;

let connectButton, startButton, recordButton;

let dataBuf = [];
let dataIndex;
let serialBuf = [];
let serialIndex;
const UNITSIZE = 6;
const DATA_SIZE = 400;
let drawIndex;
let logFlag;

const MODE_NORMAL = 0;
const MODE_START = 1;
let mode = MODE_NORMAL;
const CH_NUM = 2;

let micInput;
let timeCount;
const MIC_OFF = 0;
const MIC_ON = 1;
const MIC_START = 2;
let micFlag = MIC_OFF;
let micStartTime;

let recordBuffer;
const RECORD_OFF = 0;
const RECORD_ON = 1;
let recordMode = RECORD_OFF;
let recordIndex = 0;
let lastData = [];
const BLOCK_SIZE = 128;
const WAVE_SIZE = 2048;
let slideSize;
let waveBuffer;
const WAVE_BUFFER_NUM = 8;
let waveBufferIndex;
let waveBufferReadIndex;
const WAVE_BUFFER_SIZE = 480;

let peakCount = 0;
let detectIndex = 0;
let viewIndex = 0;
let aveVal = -1;
let averageCount = 0;
const AVERAGE_COUNT = 100;
const PEAK_TH = 300;
const PEAK_OFF_TH = 200;
const PEAK_DEAD_TIME = 16;
let deadTime = 0;
let peakDetect = false;
let peakIndex = [];
let peakInterval = [];
let peakVal = [];
const PEAK_VIEW = 20;
const AVE_R = 0.01;

const LOG_W = CANVAS_W;
const LOG_H = GRID_SIZE*4;
const LOG_X = GRID_SIZE*0;
const LOG_OFFSET = 10;
const LOG_POINT_SIZE = 4;
const LOG_MOVE_X = 8;
let logGraph = [
	{
		x: LOG_X,
		y: GRID_SIZE*0,
		width: LOG_W,
		height: GRID_SIZE*8,
		offset: GRID_SIZE*0,
		max: 2000,
		color: 'yellow',
		drawX: 0,
	},
/*
	{
		x: LOG_X,
		y: GRID_SIZE*5,
		width: LOG_W,
		height: GRID_SIZE*5,
		offset: GRID_SIZE*0,
		max: 1000,
		color: 'lightblue',
		drawX: 0,
	},
*/
];

const COUNT_TEXT_X = GRID_SIZE*6;
const COUNT_TEXT_Y = GRID_SIZE*10;
const COUNT_TEXT_SIZE = GRID_SIZE*2;
const RECORD_TEXT_X = GRID_SIZE*6;
const RECORD_TEXT_Y = GRID_SIZE*12;
const RECORD_TEXT_SIZE = GRID_SIZE;

const DEBUG = true;
const DEBUG_VIEW_X = 20;
const DEBUG_VIEW_Y = 20;
const DEBUG_VIEW_H = 20;

function preload() {
}
function graphSetup( graph ){
	graph.graphics = createGraphics(graph.width, graph.height);
	graph.graphics.clear();
	graph.graphics.background(0);
	graph.graphics.strokeWeight(1);
	graph.graphics.stroke(255);
	graph.graphics.line(0, graph.height-graph.offset, graph.width, graph.height-graph.offset);
}
function graphBeatLine( graph ){
	graph.graphics.strokeWeight(2);
	graph.graphics.stroke(255);
	for (let i=0; i<4; i++){
		const tx = graph.width*i/4;
		graph.graphics.line(tx, 0, tx, graph.height);
	}
}
function setup() {
	createCanvas(CANVAS_W, CANVAS_H);
	time = millis();
	rectMode(CENTER);

	for (let i=0; i<DATA_SIZE; i++){
		dataBuf[i] = [];
	}
	dataIndex = 0;
	dataSubIndex = 0;
	isConnected = false;
	dataCount = 0;
	dataRate = 0;
	drawIndex = 0;
	logFlag = false;

	startButton = buttonInit('start', BUTTON_W, BUTTON_H, BUTTON_X+BUTTON_M+BUTTON_W, BUTTON_Y);
	startButton.mousePressed(startFn);
	connectButton = buttonInit('connect', BUTTON_W, BUTTON_H, BUTTON_X, BUTTON_Y);
	connectButton.mousePressed(connectFn);
	recordButton = buttonInit('record', BUTTON_W, BUTTON_H, BUTTON_X+(BUTTON_M+BUTTON_W)*2, BUTTON_Y);
	recordButton.mousePressed(recordFn);

//	setInterval(micFn, 10);
	for (let i=0; i<logGraph.length; i++){
		graphSetup(logGraph[i]);
	}
}
function micFn() {
	if (micFlag==MIC_START){
		let current = int(millis()*10);
		let wave = micFFT.waveform('float');
		for (let i=0; i<10; i++){
//		for (let j=0; j<WAVE_SIZE-BLOCK_SIZE+1; j++){
			let match = true;
			slideSize = i*BLOCK_SIZE;
			for (let n=0; n<BLOCK_SIZE/4; n++){
				if (lastData[n]!==wave[WAVE_SIZE-BLOCK_SIZE-slideSize+n]){
					match = false;
					break;
				}
			}
			if (match){
				break;
			}
		}
		for (let i=0; i<BLOCK_SIZE; i++){
			lastData[i] = wave[WAVE_SIZE-BLOCK_SIZE+i];
		}
		for (let i=0; i<slideSize; i++){
			waveBuffer[waveBufferIndex].push(wave[WAVE_SIZE-slideSize+i]);
			if (waveBuffer[waveBufferIndex].length>=WAVE_BUFFER_SIZE){
				waveBufferIndex++;
				if (waveBufferIndex>=WAVE_BUFFER_NUM){
					waveBufferIndex = 0;
				}
				waveBuffer[waveBufferIndex] = [];
			}
		}
		for (let j=0; j<2; j++){
			if (waveBufferIndex===waveBufferReadIndex){
				break;
			}
			let level = 0;
			for (let i=0; i<WAVE_BUFFER_SIZE; i++){
				let l = waveBuffer[waveBufferReadIndex][i];
				if (l<0){
					l = -l;
				}
				if (l>=level){
					level = l
				}
			}
			timeCount++;
			dataCount++;
			dataBuf[dataIndex][0] = int(level*10000);
			dataBuf[dataIndex][1] = timeCount;
			dataBuf[dataIndex][2] = current;
			dataIndex++;
			if (dataIndex>=DATA_SIZE){
				dataIndex = 0;
			}
			waveBufferReadIndex++;
			if (waveBufferReadIndex>=WAVE_BUFFER_NUM){
				waveBufferReadIndex = 0;
			}
		}
	}
}
function successFn() {
	micStartTime = millis();
	timeCount = 0;
	micFlag = MIC_START;
	userStartAudio();
	console.log(micInput);
}
function errorFn() {

}
function buttonInit(text, w, h, x, y) {
	let button = createButton(text);
	button.size(w,h);
	button.position(x+BUTTON_OFFSET,y+BUTTON_OFFSET);
	button.style('font-size', '16px');
	return button;
}
function connectFn() {
	if (micFlag==MIC_OFF){
		if (micInput==null){
			micInput = new p5.AudioIn();
			micFFT = new p5.FFT(0, WAVE_SIZE);
			micFFT.setInput(micInput);
		}
		micFlag = MIC_ON;
		micInput.start(successFn);
		waveBufferIndex = 0;
		waveBufferReadIndex = 0;
		waveBuffer = [];
		for (let i=0; i<WAVE_BUFFER_NUM; i++){
			waveBuffer[i] = [];
		}
		for (let i=0; i<BLOCK_SIZE; i++){
			lastData[i] = 0;
		}
	}else{
		micInput.stop();
		micFlag = MIC_OFF;
		console.log(dataBuf);
	}
}
function startFn() {
	if (mode==MODE_START){
		mode = MODE_NORMAL;
		console.log(peakIndex, peakVal);
	}else{
		mode = MODE_START;
		recordInit();
		viewIndex = 0;
		drawIndex = dataIndex;
		detectIndex = 0;
	}
}
function recordInit() {
	recordBuffer = [];
	recordIndex = 0;
}
function recordFn() {
	if (recordMode==RECORD_OFF){
		recordMode = RECORD_ON;
		mode = MODE_START;
		recordInit();
		viewIndex = 0;
		drawIndex = dataIndex;
		detectIndex = 0;
	}else{
		recordMode = RECORD_OFF;
		mode = MODE_NORMAL;
		console.log(recordBuffer, recordIndex);
		let jsonObj = {
			'record': recordBuffer,
		}
		const fileName = 'recdata_'+year()+month()+day()+hour()+minute()+'.json';
		save(jsonObj, fileName);	
	}
}
function drawGraph(graph, data, moveX) {
	graph.graphics.strokeWeight(LOG_POINT_SIZE);
	let tY = graph.height - data*(graph.height-graph.offset)/graph.max - graph.offset;
	graph.graphics.stroke(graph.color);
	graph.graphics.line(graph.drawX, tY, graph.drawX, graph.height);
	graph.drawX += moveX;
	if (graph.drawX>=graph.width){
		graphSetup(graph);
		graph.drawX = 0;
	}
}
function drawGraphSub(graph, data) {
	graph.graphics.strokeWeight(LOG_POINT_SIZE);
	let tY = graph.height - data*(graph.height-graph.offset)/graph.max - graph.offset;
	graph.graphics.stroke(graph.subColor);
	graph.graphics.point(graph.drawX, tY);
}
function detectPeak(val) {
	let detected = false;
	if (averageCount<AVERAGE_COUNT){
		aveVal += val;
		averageCount++;
		if (averageCount>=AVERAGE_COUNT){
			aveVal = aveVal/AVERAGE_COUNT;
		}
	}else{
		const d = val-aveVal;
		if (peakDetect){
			if (d<PEAK_OFF_TH){
				peakDetect = false;
			}
		}else{
			if (deadTime>0){
				deadTime--;
			}else{
				if (d>PEAK_TH){
					peakDetect = true;
					detected = true;
					deadTime = PEAK_DEAD_TIME;
				}else{
					aveVal += d*AVE_R;
				}
			}
		}	
	}
	return detected;
}
function initDetectPeak() {
	peakDetect = false;
	peakIndex = [];
	peakInterval = [];
	aveVal = 0;
	peakVal = [];
}

function draw() {
	background(48);
	let current = millis();
	if ( (current-time)>=1000 ){
		time += 1000;
		fps = frameCount - frameCountBuffer;
		frameCountBuffer = frameCount;
		dataRate = dataCount;
		dataCount = 0;
	}
	if (DEBUG){
		stroke(128);
		strokeWeight(1);
		for (let i=0; i<CANVAS_H/GRID_SIZE; i++){
			line(0, i*GRID_SIZE, CANVAS_W, i*GRID_SIZE);
		}
		for (let i=0; i<CANVAS_W/GRID_SIZE; i++){
			line(i*GRID_SIZE, 0, i*GRID_SIZE, CANVAS_H);
		}
	}

	micFn();
	switch (mode){
	case MODE_START:
		for (let j=0; j<4; j++){
			if (drawIndex==dataIndex){
				break;
			}
			recordBuffer[recordIndex] = {};
			recordBuffer[recordIndex].data = dataBuf[drawIndex][0];
			recordBuffer[recordIndex].time = dataBuf[drawIndex][1];
			recordBuffer[recordIndex].millis = dataBuf[drawIndex][2];
			recordIndex++;
			drawGraph(logGraph[0], dataBuf[drawIndex][0], LOG_MOVE_X);
			drawIndex++;
			if (drawIndex>=DATA_SIZE){
				drawIndex = 0;
			}
		}
		for (let j=0; j<4; j++){
			if (viewIndex==recordIndex){
				break;
			}
			drawGraph(logGraph[0], recordBuffer[viewIndex].data, LOG_MOVE_X);
			viewIndex++;
		}
		while (1){
			if (detectIndex==recordIndex){
				break;
			}
			if (detectPeak(recordBuffer[detectIndex].data)){
				peakCount++;
				viewIndex = detectIndex - PEAK_VIEW;
				graphSetup(logGraph[0]);
				logGraph[0].drawX = 0;
				peakIndex.push(detectIndex);
				peakVal.push(recordBuffer[detectIndex].data);
			}
			detectIndex++;
		}
		break;
	case MODE_NORMAL:
		break;
	}
	for (let i=0; i<logGraph.length; i++){
		image(logGraph[i].graphics, logGraph[i].x, logGraph[i].y);
	}

	fill(255);
	textSize(16);
	stroke(255);
	strokeWeight(1);
	let debugY = DEBUG_VIEW_Y;
	text('fps:'+fps, DEBUG_VIEW_X, debugY);
	debugY += DEBUG_VIEW_H;
	text('dataRate'+':'+dataRate, DEBUG_VIEW_X, debugY);
	debugY += DEBUG_VIEW_H;
	text('time'+':'+timeCount, DEBUG_VIEW_X, debugY);
	debugY += DEBUG_VIEW_H;
	text('mic'+':'+micFlag, DEBUG_VIEW_X, debugY);
	debugY += DEBUG_VIEW_H;
	text('record'+':'+recordIndex, DEBUG_VIEW_X, debugY);
	debugY += DEBUG_VIEW_H;
	text('ave'+':'+aveVal, DEBUG_VIEW_X, debugY);
	debugY += DEBUG_VIEW_H;
	push();
	textAlign(RIGHT);
	textSize(COUNT_TEXT_SIZE);
	text(peakCount, COUNT_TEXT_X, COUNT_TEXT_Y);
	textSize(RECORD_TEXT_SIZE);
	text(recordIndex, RECORD_TEXT_X, RECORD_TEXT_Y);
	pop();
}
