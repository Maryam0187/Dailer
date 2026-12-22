"use strict";

const { Sequelize } = require("sequelize");
const config = require("../config/config.json");
const userModelFactory = require("./User");
const callLogModelFactory = require("./CallLog");
const leadModelFactory = require("./Lead");
const softwareLeadModelFactory = require("./SoftwareLead");
const leadUpdateModelFactory = require("./LeadUpdate");
const inviteDialLegModelFactory = require("./InviteDialLeg");
const billingSettingModelFactory = require("./BillingSetting");
const companyAddressModelFactory = require("./CompanyAddress");
const addressBotProfileModelFactory = require("./AddressBotProfile");
const addressBotTrainingExampleModelFactory = require("./AddressBotTrainingExample");
const addressBotTrainingChangeModelFactory = require("./AddressBotTrainingChange");
const salesBotProfileModelFactory = require("./SalesBotProfile");
const salesBotTrainingExampleModelFactory = require("./SalesBotTrainingExample");
const salesBotTrainingChangeModelFactory = require("./SalesBotTrainingChange");
const shiftSettingModelFactory = require("./ShiftSetting");
const billModelFactory = require("./Bill");
const billItemModelFactory = require("./BillItem");
const managerTwilioAccountModelFactory = require("./ManagerTwilioAccount");
const twilioPhoneNumberModelFactory = require("./TwilioPhoneNumber");
const twilioMainSettingModelFactory = require("./TwilioMainSetting");
const userFileModelFactory = require("./UserFile");
const userFileEditAccessModelFactory = require("./UserFileEditAccess");
const userFileViewAccessModelFactory = require("./UserFileViewAccess");
const userFileHiddenFromModelFactory = require("./UserFileHiddenFrom");
const userFileAttachmentModelFactory = require("./UserFileAttachment");
const userActivityModelFactory = require("./UserActivity");
const leaveApplicationModelFactory = require("./LeaveApplication");
const companyLeaveDateModelFactory = require("./CompanyLeaveDate");
const workflowTagModelFactory = require("./WorkflowTag");
const conversationModelFactory = require("./Conversation");
const conversationParticipantModelFactory = require("./ConversationParticipant");
const messageModelFactory = require("./Message");
const messageAttachmentModelFactory = require("./MessageAttachment");
const customerModelFactory = require("./Customer");
const customerPaymentMethodModelFactory = require("./CustomerPaymentMethod");
const customerChargeModelFactory = require("./CustomerCharge");
const paymentProcessorModelFactory = require("./PaymentProcessor");
const importBatchModelFactory = require("./ImportBatch");
const ivrNotificationModelFactory = require("./IvrNotification");
const ivrNotificationRecipientModelFactory = require("./IvrNotificationRecipient");
const userAttendanceStatsModelFactory = require("./UserAttendanceStats");
const attendancePointLogModelFactory = require("./AttendancePointLog");
const userAttendanceBadgeModelFactory = require("./UserAttendanceBadge");
const attendanceDailyRecordModelFactory = require("./AttendanceDailyRecord");
const callDailyMetricModelFactory = require("./CallDailyMetric");
const blockedNumberModelFactory = require("./BlockedNumber");

const env = process.env.NODE_ENV || "development";
const dbConfig = config[env];

let sequelize;

if (process.env.DATABASE_URL) {
  sequelize = new Sequelize(process.env.DATABASE_URL, {
    dialect: "mysql",
    logging: false,
    define: {
      timestamps: true,
      underscored: false,
      freezeTableName: true,
    },
    pool: {
      max: 5,
      min: 0,
      acquire: 30000,
      idle: 10000,
    },
  });
} else {
  sequelize = new Sequelize(
    dbConfig.database,
    dbConfig.username,
    dbConfig.password,
    {
      host: dbConfig.host,
      port: dbConfig.port,
      dialect: "mysql",
      logging: dbConfig.logging || false,
      define: dbConfig.define || {
        timestamps: true,
        underscored: false,
        freezeTableName: true,
      },
      pool: {
        max: 5,
        min: 0,
        acquire: 30000,
        idle: 10000,
      },
    },
  );
}

const db = { sequelize };
db.User = userModelFactory(sequelize, Sequelize.DataTypes);
db.CallLog = callLogModelFactory(sequelize, Sequelize.DataTypes);
db.Lead = leadModelFactory(sequelize, Sequelize.DataTypes);
db.SoftwareLead = softwareLeadModelFactory(sequelize, Sequelize.DataTypes);
db.SoftwareLeadUpdate = require("./SoftwareLeadUpdate")(sequelize, Sequelize.DataTypes);
db.LeadUpdate = leadUpdateModelFactory(sequelize, Sequelize.DataTypes);
db.InviteDialLeg = inviteDialLegModelFactory(sequelize, Sequelize.DataTypes);
db.BillingSetting = billingSettingModelFactory(sequelize, Sequelize.DataTypes);
db.CompanyAddress = companyAddressModelFactory(sequelize, Sequelize.DataTypes);
db.AddressBotProfile = addressBotProfileModelFactory(sequelize, Sequelize.DataTypes);
db.AddressBotTrainingExample = addressBotTrainingExampleModelFactory(sequelize, Sequelize.DataTypes);
db.AddressBotTrainingChange = addressBotTrainingChangeModelFactory(sequelize, Sequelize.DataTypes);
db.SalesBotProfile = salesBotProfileModelFactory(sequelize, Sequelize.DataTypes);
db.SalesBotTrainingExample = salesBotTrainingExampleModelFactory(sequelize, Sequelize.DataTypes);
db.SalesBotTrainingChange = salesBotTrainingChangeModelFactory(sequelize, Sequelize.DataTypes);
db.ShiftSetting = shiftSettingModelFactory(sequelize, Sequelize.DataTypes);
db.Bill = billModelFactory(sequelize, Sequelize.DataTypes);
db.BillItem = billItemModelFactory(sequelize, Sequelize.DataTypes);
db.ManagerTwilioAccount = managerTwilioAccountModelFactory(sequelize, Sequelize.DataTypes);
db.TwilioPhoneNumber = twilioPhoneNumberModelFactory(sequelize, Sequelize.DataTypes);
db.TwilioMainSetting = twilioMainSettingModelFactory(sequelize, Sequelize.DataTypes);
db.UserFile = userFileModelFactory(sequelize, Sequelize.DataTypes);
db.UserFileEditAccess = userFileEditAccessModelFactory(sequelize, Sequelize.DataTypes);
db.UserFileViewAccess = userFileViewAccessModelFactory(sequelize, Sequelize.DataTypes);
db.UserFileHiddenFrom = userFileHiddenFromModelFactory(sequelize, Sequelize.DataTypes);
db.UserFileAttachment = userFileAttachmentModelFactory(sequelize, Sequelize.DataTypes);
db.UserActivity = userActivityModelFactory(sequelize, Sequelize.DataTypes);
db.LeaveApplication = leaveApplicationModelFactory(sequelize, Sequelize.DataTypes);
db.CompanyLeaveDate = companyLeaveDateModelFactory(sequelize, Sequelize.DataTypes);
db.WorkflowTag = workflowTagModelFactory(sequelize, Sequelize.DataTypes);
db.Conversation = conversationModelFactory(sequelize, Sequelize.DataTypes);
db.ConversationParticipant = conversationParticipantModelFactory(sequelize, Sequelize.DataTypes);
db.Message = messageModelFactory(sequelize, Sequelize.DataTypes);
db.MessageAttachment = messageAttachmentModelFactory(sequelize, Sequelize.DataTypes);
db.Customer = customerModelFactory(sequelize, Sequelize.DataTypes);
db.CustomerPaymentMethod = customerPaymentMethodModelFactory(sequelize, Sequelize.DataTypes);
db.CustomerCharge = customerChargeModelFactory(sequelize, Sequelize.DataTypes);
db.PaymentProcessor = paymentProcessorModelFactory(sequelize, Sequelize.DataTypes);
db.ImportBatch = importBatchModelFactory(sequelize, Sequelize.DataTypes);
db.IvrNotification = ivrNotificationModelFactory(sequelize, Sequelize.DataTypes);
db.IvrNotificationRecipient = ivrNotificationRecipientModelFactory(sequelize, Sequelize.DataTypes);
db.UserAttendanceStats = userAttendanceStatsModelFactory(sequelize, Sequelize.DataTypes);
db.AttendancePointLog = attendancePointLogModelFactory(sequelize, Sequelize.DataTypes);
db.UserAttendanceBadge = userAttendanceBadgeModelFactory(sequelize, Sequelize.DataTypes);
db.AttendanceDailyRecord = attendanceDailyRecordModelFactory(sequelize, Sequelize.DataTypes);
db.CallDailyMetric = callDailyMetricModelFactory(sequelize, Sequelize.DataTypes);
db.BlockedNumber = blockedNumberModelFactory(sequelize, Sequelize.DataTypes);

for (const modelName of Object.keys(db)) {
  const model = db[modelName];
  if (model && model.associate) {
    model.associate(db);
  }
}

module.exports = db;
