'use strict';
// Fixed destination only. No ledger, photo, account, location or device data.
const feedbackFormURL="https://docs.google.com/forms/d/e/1FAIpQLScGX-sg4u6RPXH70NQZ4Wd7_CwoEoqnGviFSTk7ZS1rfHKxrQ/viewform";

function feedbackLabel(){return calText('意見回饋','Feedback','意见反馈','フィードバック','의견 보내기')}
function feedbackHeader(){
 const label=feedbackLabel();
 if(!feedbackFormURL)return '<button type="button" class="feedbackButton" disabled>'+label+'</button>';
 if(window.PriceAndroid)return '<button type="button" class="feedbackButton" data-act="feedback">'+label+'</button>';
 return '<a class="feedbackButton" href="'+feedbackFormURL+'" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">'+label+'</a>';
}
function openFeedback(){
 if(feedbackFormURL&&window.PriceAndroid?.openFeedback)window.PriceAndroid.openFeedback();
}
